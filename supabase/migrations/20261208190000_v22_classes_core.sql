-- v22: klases, uzdevumi, iesniegumi, atgādinājumi, Google Classroom imports (BACKLOG punkts 13).
-- Darbojas gan Supabase, gan tīrā PostgreSQL 16. Tiesības, politikas, rpc_* un pg_cron: 20261208190100_v22_classes_rls.sql.
--   1. clubs.kind 'group' vai 'class'. Veidu pēc izveides mainīt nevar. Galvenā grupa nav klase. Klase vienmēr privāta:
--      izveidojot visibility kļūst 'private', vēlāk 'public' atsaka CHECK (23514).
--   2. Klasei trešais kanāls ('assignments','uzdevumi','uzdevumi', 2). Kanāls 'assignments' der tikai klasē.
--   3. Skolotājs ir klases administrators (club_members.role = 'admin', līdz 5, schema.sql max_5_admins).
--   4. assignments un assignment_submissions. Rakstīšana tikai caur funkcijām zemāk (pārlūkam rpc_* rls failā).
--   5. notifications: paziņojumi lietotnē. vaibo_send_assignment_reminders ieliek 24 h un 2 h atgādinājumus.
--   6. classroom_tokens (tikai serveris), classroom_links, vaibo_classroom_upsert (tikai serveris).
--   7. Faili: uzdevuma failu redz klase, iesnieguma failu tikai iesniedzējs, skolotāji un globālie administratori.
--      Uzdevumu un iesniegumu faili skaitās lietoti, tāpēc Storage tīrīšana (v16) tos nedzēš.
--   8. reports.target_type 'assignment'. Ziņot var tikai par uzdevumu, ko redzi. "Noņemt" uzdevumu mīksti dzēš.
-- Lietotājs funkcijās nāk kā parametrs p_user, jo lokālajā testu datubāzē auth.uid() nav (kā v18 soft_delete_post).

-- ============================================================
-- 1. Grupas veids
-- ============================================================
alter table clubs add column if not exists kind text not null default 'group';

alter table clubs drop constraint if exists clubs_kind_check;
alter table clubs add constraint clubs_kind_check check (kind in ('group', 'class'));
alter table clubs drop constraint if exists clubs_main_not_class;
alter table clubs add constraint clubs_main_not_class check (not (is_main and kind = 'class'));
alter table clubs drop constraint if exists clubs_class_private;
alter table clubs add constraint clubs_class_private check (kind <> 'class' or visibility = 'private');

create or replace function guard_club_kind() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'UPDATE' then
    if new.kind is distinct from old.kind then
      raise exception 'Grupas veidu pēc izveides mainīt nevar.' using errcode = 'P0001';
    end if;
    return new;
  end if;
  -- Klase ir slēgta: skolēnu darbi un vērtējumi nav publiski. Forma var sūtīt 'public', klase tik un tā ir privāta.
  if new.kind = 'class' then
    new.visibility := 'private';
  end if;
  return new;
end $$;

drop trigger if exists clubs_kind_guard on clubs;
create trigger clubs_kind_guard before insert or update of kind on clubs
  for each row execute function guard_club_kind();

-- ============================================================
-- 2. Kanāls "uzdevumi"
-- ============================================================
alter table channels drop constraint if exists channels_kind_check;
alter table channels add constraint channels_kind_check check (kind in ('chat', 'forum', 'assignments'));

-- v2 funkcija plus klases kanāls.
create or replace function create_club_defaults() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into channels (club_id, kind, slug, name, position)
  values (new.id, 'chat', 'cats', 'čats', 0),
         (new.id, 'forum', 'forums', 'forums', 1)
  on conflict (club_id, slug) do nothing;

  if new.kind = 'class' then
    insert into channels (club_id, kind, slug, name, position)
    values (new.id, 'assignments', 'uzdevumi', 'uzdevumi', 2)
    on conflict (club_id, slug) do nothing;
  end if;

  if new.created_by is not null and not new.is_main then
    insert into club_members (club_id, user_id, role)
    values (new.id, new.created_by, 'admin')
    on conflict (club_id, user_id) do update set role = 'admin';
  end if;
  return null;
end $$;

-- Grupas administrators kanālus pārvalda pats (v2 manage_channels). Uzdevumu kanāls parastā grupā nav vajadzīgs.
create or replace function guard_channel_kind() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.kind = 'assignments'
     and not exists (select 1 from clubs where id = new.club_id and kind = 'class') then
    raise exception 'Uzdevumu kanāls ir tikai klases grupā.' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists channels_kind_guard on channels;
create trigger channels_kind_guard before insert or update of kind, club_id on channels
  for each row execute function guard_channel_kind();

-- ============================================================
-- 3. Skolotājs
-- ============================================================
create or replace function vaibo_is_teacher(p_club uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from club_members m join clubs c on c.id = m.club_id
    where m.club_id = p_club and m.user_id = p_user and m.role = 'admin' and c.kind = 'class')
$$;

-- ============================================================
-- 4. Uzdevumi
-- ============================================================
create table if not exists assignments (
  id                  uuid primary key default gen_random_uuid(),
  club_id             uuid not null references clubs(id) on delete cascade,
  title               text not null check (vaibo_text_ok(title, 3, 140)),
  description         text check (description is null or vaibo_text_ok(description, 0, 4000, true)),
  due_at              timestamptz,
  link_url            text check (link_url is null or vaibo_https_url_ok(link_url, 500)),
  attachment_id       uuid references attachments(id) on delete set null,
  created_by          uuid references profiles(id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  source              text not null default 'vaibo' check (source in ('vaibo', 'classroom')),
  classroom_course_id text check (classroom_course_id is null or classroom_course_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  classroom_work_id   text check (classroom_work_id is null or classroom_work_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  classroom_link      text check (classroom_link is null
                                  or (classroom_link ~ '^https://classroom\.google\.com/'
                                      and vaibo_https_url_ok(classroom_link, 500))),
  deleted_at          timestamptz,
  is_demo             boolean not null default false,
  check (source = 'vaibo' or classroom_work_id is not null)
);
create unique index if not exists assignments_classroom_work_unique
  on assignments (club_id, classroom_work_id) where classroom_work_id is not null;
create index if not exists assignments_club_due on assignments (club_id, due_at);
create unique index if not exists assignments_attachment_once on assignments (attachment_id) where attachment_id is not null;
alter table assignments enable row level security;

create table if not exists assignment_submissions (
  assignment_id  uuid not null references assignments(id) on delete cascade,
  user_id        uuid not null references profiles(id) on delete cascade,
  body           text check (body is null or vaibo_text_ok(body, 0, 2000, true)),
  link_url       text check (link_url is null
                             or (link_url ~ '^https?://[^[:space:]<>"''`\\]+$' and vaibo_text_ok(link_url, 0, 500))),
  attachment_id  uuid references attachments(id) on delete set null,
  submitted_at   timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  grade          text check (grade is null or vaibo_text_ok(grade, 1, 20)),
  feedback       text check (feedback is null or vaibo_text_ok(feedback, 0, 2000, true)),
  graded_by      uuid references profiles(id) on delete set null,
  graded_at      timestamptz,
  is_demo        boolean not null default false,
  primary key (assignment_id, user_id),
  -- Vērtējums un komentārs ir tikai kopā ar graded_at. Novērtēts darbs bez vērtējuma un komentāra nav.
  constraint assignment_submissions_graded_check check ((graded_at is null) = (grade is null and feedback is null))
);
create index if not exists assignment_submissions_user on assignment_submissions (user_id);
create unique index if not exists assignment_submissions_attachment_once
  on assignment_submissions (attachment_id) where attachment_id is not null;
alter table assignment_submissions enable row level security;

-- Iesniegšanas ātruma limits: katrs iesniegums (arī atkārtots tam pašam uzdevumam) ir viena rinda.
create table if not exists assignment_submit_log (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references profiles(id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index if not exists assignment_submit_log_user_created on assignment_submit_log (user_id, created_at);
alter table assignment_submit_log enable row level security;

create or replace function assignment_club_id(p_assignment uuid) returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select club_id from assignments where id = p_assignment
$$;

-- ============================================================
-- 5. Faili uzdevumos un iesniegumos
-- ============================================================
-- v14 funkcija plus uzdevumi un iesniegumi. Storage tīrīšana (v16, v18) dzēš tikai nelietotus failus.
create or replace function attachment_in_use(p_attachment uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from messages where attachment_id = p_attachment)
      or exists (select 1 from comments where attachment_id = p_attachment)
      or exists (select 1 from posts where attachment_id = p_attachment)
      or exists (select 1 from assignments where attachment_id = p_attachment)
      or exists (select 1 from assignment_submissions where attachment_id = p_attachment)
$$;

-- v18 funkcija plus:
--   uzdevuma failu redz klases biedri, izdzēsta uzdevuma failu tikai skolotāji un globālie administratori;
--   iesnieguma failu redz tikai augšupielādētājs (agrāk atgriezts), klases skolotāji un globālie administratori.
--   Klasesbiedrs to neredz, lai gan ir grupas biedrs.
create or replace function attachment_visible(p_attachment uuid, p_user uuid) returns boolean
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  a          attachments;
  v_admin    boolean;
  v_readable boolean;
begin
  select * into a from attachments where id = p_attachment;
  if not found then
    return false;
  end if;
  if p_user is not null and a.uploader_id = p_user then
    return true;
  end if;
  v_admin := p_user is not null and exists (select 1 from profiles where id = p_user and is_global_admin);
  v_readable := v_admin
    or exists (select 1 from clubs where id = a.club_id and visibility = 'public')
    or (p_user is not null and exists (select 1 from club_members where club_id = a.club_id and user_id = p_user));
  if not v_readable then
    return false;
  end if;
  return exists (select 1 from messages where attachment_id = p_attachment and p_user is not null
                   and (deleted_at is null or v_admin))
      or exists (select 1 from comments cm join posts p on p.id = cm.post_id
                 where cm.attachment_id = p_attachment
                   and ((cm.deleted_at is null and p.deleted_at is null) or v_admin))
      or exists (select 1 from posts where attachment_id = p_attachment and (deleted_at is null or v_admin))
      or exists (select 1 from assignments s where s.attachment_id = p_attachment and p_user is not null
                   and (s.deleted_at is null or v_admin or vaibo_is_teacher(s.club_id, p_user)))
      or exists (select 1 from assignment_submissions sub join assignments s on s.id = sub.assignment_id
                 where sub.attachment_id = p_attachment and p_user is not null
                   and (v_admin or vaibo_is_teacher(s.club_id, p_user)));
end $$;

-- Fails no tās pašas grupas, vēl nekur nepievienots. Uzdevumam (p_uploader null): augšupielādējis klases skolotājs.
-- Iesniegumam: augšupielādējis pats skolēns. FOR UPDATE kā guard_attachment_link: divi ieraksti ar vienu failu iet pēc kārtas.
create or replace function vaibo_check_class_attachment(p_attachment uuid, p_club uuid, p_uploader uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  a attachments;
begin
  select * into a from attachments where id = p_attachment for update;
  if not found or a.club_id is distinct from p_club
     or (p_uploader is null and not vaibo_is_teacher(p_club, a.uploader_id))
     or (p_uploader is not null and a.uploader_id is distinct from p_uploader) then
    raise exception 'Šo failu šeit pievienot nevar' using errcode = 'P0001';
  end if;
  if attachment_in_use(p_attachment) then
    raise exception 'Šo failu jau pievienoji citur' using errcode = 'P0001';
  end if;
end $$;

-- Ārējās atslēgas "on delete set null": faila rinda jau izdzēsta, ieraksts paliek bez faila.
create or replace function vaibo_attachment_cleared(p_new uuid, p_old uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select p_new is null and p_old is not null and not exists (select 1 from attachments where id = p_old)
$$;

create or replace function guard_assignment() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'UPDATE' then
    if new.club_id is distinct from old.club_id then
      raise exception 'Uzdevumu nevar pārcelt uz citu grupu' using errcode = 'P0001';
    end if;
  elsif not exists (select 1 from clubs where id = new.club_id and kind = 'class') then
    raise exception 'Uzdevumi ir tikai klases grupā.' using errcode = 'P0001';
  end if;
  if new.attachment_id is not null
     and (tg_op = 'INSERT' or new.attachment_id is distinct from old.attachment_id) then
    perform vaibo_check_class_attachment(new.attachment_id, new.club_id, null);
  end if;
  return new;
end $$;

drop trigger if exists assignments_guard on assignments;
create trigger assignments_guard before insert or update on assignments
  for each row execute function guard_assignment();

-- Iesniedz tikai klases biedrs, kas nav skolotājs, tikai neizdzēstam uzdevumam.
-- Novērtētā darbā skolēna daļu (teksts, saite, fails) mainīt nevar.
create or replace function guard_assignment_submission() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  s assignments;
begin
  select * into s from assignments where id = new.assignment_id;
  if tg_op = 'UPDATE' then
    if new.assignment_id is distinct from old.assignment_id or new.user_id is distinct from old.user_id then
      raise exception 'Iesniegumu nevar pārcelt' using errcode = 'P0001';
    end if;
    if old.graded_at is not null
       and ((new.body, new.link_url) is distinct from (old.body, old.link_url)
            or (new.attachment_id is distinct from old.attachment_id
                and not vaibo_attachment_cleared(new.attachment_id, old.attachment_id))) then
      raise exception 'Darbs jau ir novērtēts.' using errcode = 'P0001';
    end if;
  else
    if not found or s.deleted_at is not null
       or not exists (select 1 from club_members where club_id = s.club_id and user_id = new.user_id) then
      raise exception 'Uzdevums nav atrasts.' using errcode = 'P0001';
    end if;
    if vaibo_is_teacher(s.club_id, new.user_id) then
      raise exception 'Skolotājs darbu neiesniedz.' using errcode = '42501';
    end if;
  end if;
  if new.attachment_id is not null
     and (tg_op = 'INSERT' or new.attachment_id is distinct from old.attachment_id) then
    perform vaibo_check_class_attachment(new.attachment_id, s.club_id, new.user_id);
  end if;
  return new;
end $$;

drop trigger if exists assignment_submissions_guard on assignment_submissions;
create trigger assignment_submissions_guard before insert or update on assignment_submissions
  for each row execute function guard_assignment_submission();

-- ============================================================
-- 6. Statuss
-- ============================================================
create or replace function vaibo_assignment_status(p_assignment uuid, p_user uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when sub.graded_at is not null then 'graded'
    when sub.assignment_id is not null then 'submitted'
    when s.due_at < now() then 'late'
    else 'not_started'
  end
  from assignments s
  left join assignment_submissions sub on sub.assignment_id = s.id and sub.user_id = p_user
  where s.id = p_assignment
$$;

-- ============================================================
-- 7. Skolotāja darbības
-- ============================================================
-- Kļūda neatklāj svešas klases uzdevumu: ne-biedram "Uzdevums nav atrasts.", biedram bez lomas 42501.
create or replace function vaibo_assignment_for_teacher(p_id uuid, p_user uuid, p_denied text) returns assignments
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  s assignments;
begin
  select * into s from assignments where id = p_id and deleted_at is null for no key update;
  if not found or p_user is null
     or not exists (select 1 from club_members where club_id = s.club_id and user_id = p_user) then
    raise exception 'Uzdevums nav atrasts.' using errcode = 'P0001';
  end if;
  if not vaibo_is_teacher(s.club_id, p_user) then
    raise exception '%', p_denied using errcode = '42501';
  end if;
  return s;
end $$;

create or replace function assignment_create(
  p_user uuid, p_club uuid, p_title text, p_description text, p_due_at timestamptz, p_link_url text, p_attachment uuid
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_id uuid;
begin
  if p_user is null or not vaibo_is_teacher(p_club, p_user) then
    raise exception 'Uzdevumus var veidot tikai skolotājs.' using errcode = '42501';
  end if;
  insert into assignments (club_id, title, description, due_at, link_url, attachment_id, created_by)
  values (p_club, p_title, nullif(p_description, ''), p_due_at, nullif(p_link_url, ''), p_attachment, p_user)
  returning id into v_id;
  return v_id;
end $$;

-- Visi lauki tiek pārrakstīti: null notīra aprakstu, termiņu, saiti un failu.
create or replace function assignment_update(
  p_user uuid, p_id uuid, p_title text, p_description text, p_due_at timestamptz, p_link_url text, p_attachment uuid
) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform vaibo_assignment_for_teacher(p_id, p_user, 'Uzdevumus var labot tikai skolotājs.');
  update assignments
     set title = p_title, description = nullif(p_description, ''), due_at = p_due_at,
         link_url = nullif(p_link_url, ''), attachment_id = p_attachment, updated_at = now()
   where id = p_id;
end $$;

create or replace function assignment_delete(p_user uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform vaibo_assignment_for_teacher(p_id, p_user, 'Uzdevumus var dzēst tikai skolotājs.');
  update assignments set deleted_at = now(), updated_at = now() where id = p_id;
end $$;

create or replace function assignment_grade(p_user uuid, p_assignment uuid, p_student uuid, p_grade text, p_feedback text)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_grade    text := nullif(btrim(p_grade), '');
  v_feedback text := nullif(btrim(p_feedback), '');
begin
  perform vaibo_assignment_for_teacher(p_assignment, p_user, 'Vērtēt var tikai skolotājs.');
  if v_grade is null and v_feedback is null then
    raise exception 'Ieraksti vērtējumu vai komentāru.' using errcode = 'P0001';
  end if;
  update assignment_submissions
     set grade = v_grade, feedback = v_feedback, graded_by = p_user, graded_at = now(), updated_at = now()
   where assignment_id = p_assignment and user_id = p_student;
  if not found then
    raise exception 'Skolēns vēl nav iesniedzis.' using errcode = 'P0001';
  end if;
end $$;

-- ============================================================
-- 8. Skolēna darbības
-- ============================================================
-- Atgriež jauno statusu. Atkārtota iesniegšana pārraksta tekstu, saiti un failu. Limits: 30 iesniegumi stundā.
create or replace function assignment_submit(p_user uuid, p_assignment uuid, p_body text, p_link_url text, p_attachment uuid)
returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_limit  constant integer  := 30;
  c_window constant interval := interval '1 hour';
  s        assignments;
  sub      assignment_submissions;
begin
  select * into s from assignments where id = p_assignment and deleted_at is null for share;
  if not found or p_user is null
     or not exists (select 1 from club_members where club_id = s.club_id and user_id = p_user) then
    raise exception 'Uzdevums nav atrasts.' using errcode = 'P0001';
  end if;
  if vaibo_is_teacher(s.club_id, p_user) then
    raise exception 'Skolotājs darbu neiesniedz.' using errcode = '42501';
  end if;

  -- Profila rinda sakārto vienlaicīgus pieprasījumus (kā v13 ātruma limiti).
  perform 1 from profiles where id = p_user for no key update;
  delete from assignment_submit_log where user_id = p_user and created_at < now() - c_window;
  if (select count(*) from assignment_submit_log where user_id = p_user) >= c_limit then
    raise exception 'Pārāk daudz iesniegumu. Pamēģini pēc stundas.' using errcode = 'P0001';
  end if;

  select * into sub from assignment_submissions where assignment_id = p_assignment and user_id = p_user for update;
  if found and sub.graded_at is not null then
    raise exception 'Darbs jau ir novērtēts.' using errcode = 'P0001';
  end if;

  insert into assignment_submit_log (user_id) values (p_user);
  insert into assignment_submissions (assignment_id, user_id, body, link_url, attachment_id)
  values (p_assignment, p_user, nullif(p_body, ''), nullif(p_link_url, ''), p_attachment)
  on conflict (assignment_id, user_id) do update
    set body = excluded.body, link_url = excluded.link_url, attachment_id = excluded.attachment_id,
        submitted_at = now(), updated_at = now();
  return vaibo_assignment_status(p_assignment, p_user);
end $$;

create or replace function assignment_unsubmit(p_user uuid, p_assignment uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  sub assignment_submissions;
begin
  select * into sub from assignment_submissions where assignment_id = p_assignment and user_id = p_user for update;
  if not found or p_user is null then
    raise exception 'Darbs nav iesniegts.' using errcode = 'P0001';
  end if;
  if sub.graded_at is not null then
    raise exception 'Darbs jau ir novērtēts.' using errcode = 'P0001';
  end if;
  delete from assignment_submissions where assignment_id = p_assignment and user_id = p_user;
end $$;

-- ============================================================
-- 9. Paziņojumi
-- ============================================================
-- Punkts 10 pievienos citus veidus: jāmaina tikai notifications_kind_check un notifications_assignment_check.
create table if not exists notifications (
  id             bigint generated always as identity primary key,
  user_id        uuid not null references profiles(id) on delete cascade,
  kind           text not null,
  assignment_id  uuid references assignments(id) on delete cascade,
  title          text not null check (vaibo_text_ok(title, 1, 200)),
  -- Tikai relatīvs ceļš šajā vietnē. '//' un '\' sākumā pārlūks atvērtu citu vietni.
  link           text not null check (char_length(link) <= 500 and link ~ '^/[^/\\]' and link !~ '[[:space:]<>"''`\\]'),
  created_at     timestamptz not null default now(),
  read_at        timestamptz,
  constraint notifications_kind_check check (kind in ('assignment_due_24h', 'assignment_due_2h')),
  constraint notifications_assignment_check check (kind not like 'assignment_%' or assignment_id is not null),
  constraint notifications_user_assignment_kind_key unique (user_id, assignment_id, kind)
);
create index if not exists notifications_user_created on notifications (user_id, created_at desc);
create index if not exists notifications_assignment on notifications (assignment_id);
alter table notifications enable row level security;

-- Atgādinājumi klases biedriem, kas nav skolotāji un nav iesnieguši. Atkārtots izsaukums neko nedublē.
-- 24 h logs ietver arī 2 h logu, tāpēc uzdevums ar termiņu pēc 1 h dod abus paziņojumus (teksts der abiem).
create or replace function vaibo_send_assignment_reminders(p_now timestamptz default now()) returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_count integer;
begin
  insert into notifications (user_id, kind, assignment_id, title, link)
  select m.user_id, w.kind, s.id,
         w.prefix || s.title,
         '/g/' || c.slug || '/uzdevumi?u=' || s.id::text
  from assignments s
  join clubs c on c.id = s.club_id
  join club_members m on m.club_id = s.club_id
  cross join (values ('assignment_due_24h', interval '24 hours', 'Termiņš tuvāko 24 stundu laikā: '),
                     ('assignment_due_2h', interval '2 hours', 'Termiņš tuvāko 2 stundu laikā: ')) as w(kind, ahead, prefix)
  where s.deleted_at is null
    and not s.is_demo
    and s.due_at > p_now
    and s.due_at <= p_now + w.ahead
    and not vaibo_is_teacher(s.club_id, m.user_id)
    and not exists (select 1 from assignment_submissions sub where sub.assignment_id = s.id and sub.user_id = m.user_id)
  on conflict (user_id, assignment_id, kind) do nothing;
  get diagnostics v_count = row_count;
  return v_count;
end $$;

create or replace function notifications_mark_read(p_user uuid, p_ids bigint[] default null) returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_count integer;
begin
  update notifications set read_at = now()
   where user_id = p_user and read_at is null and (p_ids is null or id = any(p_ids));
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- ============================================================
-- 10. Google Classroom
-- ============================================================
-- Žetoni tikai serverim (service role). Pārlūkam nav nekādu tiesību, RLS bez politikām.
create table if not exists classroom_tokens (
  user_id        uuid primary key references profiles(id) on delete cascade,
  access_token   text not null,
  refresh_token  text,
  expires_at     timestamptz not null,
  scope          text,
  updated_at     timestamptz not null default now()
);
alter table classroom_tokens enable row level security;

create table if not exists classroom_links (
  club_id         uuid primary key references clubs(id) on delete cascade,
  course_id       text not null check (course_id ~ '^[A-Za-z0-9_-]{1,64}$'),
  course_name     text check (course_name is null or char_length(course_name) <= 200),
  linked_by       uuid references profiles(id) on delete set null,
  last_synced_at  timestamptz,
  last_error      text check (last_error is null or char_length(last_error) <= 300),
  created_at      timestamptz not null default now()
);
alter table classroom_links enable row level security;

-- Classroom teksts var saturēt zīmes, ko vaibo_text_ok aizliedz (v13). Tās izmet, rindas beigas vienas rindas laukā
-- aizstāj ar atstarpi, garumu nogriež. Atgriež null, ja nekas nepaliek.
create or replace function vaibo_clean_text(p text, p_max integer, p_multiline boolean) returns text
language sql immutable parallel safe as $$
  select nullif(btrim(left(regexp_replace(
           case when p_multiline then p else regexp_replace(p, '[\u0009\u000A\u000D  ]+', ' ', 'g') end,
           '[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F؜​‎‏‪-‮⁠⁦-⁩﻿]',
           '', 'g'), p_max)), '')
$$;

-- p_items: [{work_id, title, description, due_at, link}]. Unikāls (club_id, classroom_work_id): atkārtots imports atjauno.
-- deleted_at netiek aiztikts: skolotāja izdzēsts uzdevums paliek izdzēsts arī pēc sinhronizācijas.
-- Vienāds work_id vienā sarakstā: der pēdējais. Atgriež ievietoto un atjaunoto rindu skaitu.
create or replace function vaibo_classroom_upsert(p_club uuid, p_course_id text, p_items jsonb) returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_max_items constant integer := 500;
  v_count     integer;
  v_linked_by uuid;
begin
  if not exists (select 1 from clubs where id = p_club and kind = 'class') then
    raise exception 'Classroom var piesaistīt tikai klases grupai' using errcode = 'P0001';
  end if;
  if p_course_id is null or p_course_id !~ '^[A-Za-z0-9_-]{1,64}$' then
    raise exception 'Nederīgs Classroom kursa ID' using errcode = 'P0001';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > c_max_items then
    raise exception 'Uzdevumiem jābūt sarakstam līdz 500' using errcode = 'P0001';
  end if;
  if exists (select 1 from jsonb_array_elements(p_items) e
             where jsonb_typeof(e) <> 'object' or coalesce(e->>'work_id', '') !~ '^[A-Za-z0-9_-]{1,64}$') then
    raise exception 'Nederīgs Classroom uzdevuma ID' using errcode = 'P0001';
  end if;

  insert into classroom_links (club_id, course_id, last_synced_at)
  values (p_club, p_course_id, now())
  on conflict (club_id) do update set course_id = excluded.course_id, last_synced_at = now(), last_error = null
  returning linked_by into v_linked_by;

  insert into assignments (club_id, title, description, due_at, created_by, source,
                           classroom_course_id, classroom_work_id, classroom_link)
  select p_club, i.title, i.description, i.due_at, v_linked_by, 'classroom', p_course_id, i.work_id, i.link
  from (
    select distinct on (x.e->>'work_id')
           x.e->>'work_id' as work_id,
           coalesce(case when vaibo_text_ok(t.title, 3, 140) then t.title end,
                    btrim(left('Classroom uzdevums ' || coalesce(t.title, ''), 140))) as title,
           vaibo_clean_text(x.e->>'description', 4000, true) as description,
           nullif(x.e->>'due_at', '')::timestamptz as due_at,
           case when x.e->>'link' ~ '^https://classroom\.google\.com/' and vaibo_https_url_ok(x.e->>'link', 500)
                then x.e->>'link' end as link
    from jsonb_array_elements(p_items) with ordinality as x(e, n)
    cross join lateral (select vaibo_clean_text(x.e->>'title', 140, false) as title) t
    order by x.e->>'work_id', x.n desc
  ) i
  on conflict (club_id, classroom_work_id) where classroom_work_id is not null do update
    set title = excluded.title, description = excluded.description, due_at = excluded.due_at,
        classroom_course_id = excluded.classroom_course_id, classroom_link = excluded.classroom_link,
        updated_at = now();
  get diagnostics v_count = row_count;
  return v_count;
end $$;

-- ============================================================
-- 11. Ziņot par uzdevumu
-- ============================================================
alter table reports drop constraint if exists reports_target_type_check;
alter table reports add constraint reports_target_type_check
  check (target_type in ('post', 'comment', 'profile', 'ship', 'message', 'assignment'));

-- Ziņot var tikai par uzdevumu, ko redzi: klases biedrs vai globālais administrators, uzdevums nav izdzēsts.
-- Citiem veidiem pārbaude paliek kā līdz šim (rls.sql file_report: reporter_id = auth.uid()).
create or replace function guard_report_target() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.target_type = 'assignment' and not exists (
       select 1 from assignments s
       where s.id = new.target_id and s.deleted_at is null
         and (vaibo_is_global_admin(new.reporter_id)
              or exists (select 1 from club_members m where m.club_id = s.club_id and m.user_id = new.reporter_id))) then
    raise exception 'Uzdevums nav atrasts.' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists reports_target_guard on reports;
create trigger reports_target_guard before insert on reports
  for each row execute function guard_report_target();

-- v18 funkcija plus 'assignment': "Noņemt" mīksti dzēš uzdevumu.
create or replace function moderate_report(p_report uuid, p_user uuid, p_action text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r         reports;
  v_found   boolean := false;
  v_removed boolean := false;
  v_closed  integer := 0;
begin
  if not vaibo_is_global_admin(p_user) then
    raise exception 'Ziņojumus izskata tikai globālais administrators' using errcode = 'P0001';
  end if;
  if p_action is null or p_action not in ('remove', 'dismiss') then
    raise exception 'Darbība ir remove vai dismiss' using errcode = 'P0001';
  end if;
  select * into r from reports where id = p_report for update;
  if not found then
    raise exception 'Ziņojums nav atrasts' using errcode = 'P0001';
  end if;

  if p_action = 'dismiss' then
    if r.status = 'resolved' then
      raise exception 'Ziņojums jau ir atrisināts, saturs noņemts' using errcode = 'P0001';
    end if;
    if r.status = 'open' then
      update reports set status = 'dismissed', handled_by = p_user where id = r.id;
      v_closed := 1;
    end if;
    return jsonb_build_object('report_id', r.id, 'action', p_action, 'status', 'dismissed',
      'target_type', r.target_type, 'target_id', r.target_id,
      'target_found', null, 'target_removed', false, 'reports_closed', v_closed);
  end if;

  if r.target_type = 'ship' then
    raise exception 'Projektu šeit noņemt nevar. To dara projektu izskatīšanā.' using errcode = 'P0001';
  elsif r.target_type = 'profile' then
    raise exception 'Profilu šeit noņemt nevar. Kontu dzēš Supabase Auth panelī.' using errcode = 'P0001';
  elsif r.target_type = 'message' then
    update messages set deleted_at = now() where id = r.target_id and deleted_at is null;
    v_removed := found;
    v_found := v_removed or exists (select 1 from messages where id = r.target_id);
  elsif r.target_type = 'post' then
    update posts set deleted_at = now(), deleted_by = p_user where id = r.target_id and deleted_at is null;
    v_removed := found;
    v_found := v_removed or exists (select 1 from posts where id = r.target_id);
  elsif r.target_type = 'comment' then
    update comments set deleted_at = now(), deleted_by = p_user where id = r.target_id and deleted_at is null;
    v_removed := found;
    v_found := v_removed or exists (select 1 from comments where id = r.target_id);
  elsif r.target_type = 'assignment' then
    update assignments set deleted_at = now(), updated_at = now() where id = r.target_id and deleted_at is null;
    v_removed := found;
    v_found := v_removed or exists (select 1 from assignments where id = r.target_id);
  end if;

  update reports set status = 'resolved', handled_by = p_user
   where target_type = r.target_type and target_id = r.target_id
     and (status = 'open' or id = r.id) and status <> 'resolved';
  get diagnostics v_closed = row_count;

  return jsonb_build_object('report_id', r.id, 'action', p_action, 'status', 'resolved',
    'target_type', r.target_type, 'target_id', r.target_id,
    'target_found', v_found, 'target_removed', v_removed, 'reports_closed', v_closed);
end $$;

-- ============================================================
-- 12. Demo dati
-- ============================================================
-- v10 funkcija plus uzdevumi un iesniegumi (pirms grupām, citādi tie aiziet ar cascade un skaits būtu 0).
create or replace function delete_demo_data() returns jsonb
language plpgsql as $$
declare
  v_emoji       integer;
  v_messages    integer;
  v_comments    integer;
  v_posts       integer;
  v_ships       integer;
  v_events      integer;
  v_submissions integer;
  v_assignments integer;
  v_clubs       integer;
  v_profiles    integer;
begin
  delete from emoji_reactions where is_demo; get diagnostics v_emoji = row_count;
  delete from messages where is_demo; get diagnostics v_messages = row_count;
  delete from comments where is_demo; get diagnostics v_comments = row_count;
  delete from posts    where is_demo; get diagnostics v_posts    = row_count;
  delete from ships    where is_demo; get diagnostics v_ships    = row_count;
  delete from events   where is_demo; get diagnostics v_events   = row_count;
  delete from assignment_submissions where is_demo; get diagnostics v_submissions = row_count;
  delete from assignments where is_demo; get diagnostics v_assignments = row_count;
  delete from clubs    where is_demo; get diagnostics v_clubs    = row_count;
  delete from profiles where is_demo; get diagnostics v_profiles = row_count;

  return jsonb_build_object(
    'emoji_reactions', v_emoji,
    'messages', v_messages, 'comments', v_comments, 'posts', v_posts,
    'ships', v_ships, 'events', v_events,
    'assignment_submissions', v_submissions, 'assignments', v_assignments,
    'clubs', v_clubs, 'profiles', v_profiles);
end $$;

-- ============================================================
-- 13. Tiesības (pilnais saraksts rls failā)
-- ============================================================
revoke all on assignments, assignment_submissions, assignment_submit_log, notifications,
  classroom_tokens, classroom_links from public;
revoke execute on function
  guard_club_kind(), guard_channel_kind(), vaibo_is_teacher(uuid, uuid), assignment_club_id(uuid),
  vaibo_check_class_attachment(uuid, uuid, uuid), vaibo_attachment_cleared(uuid, uuid),
  guard_assignment(), guard_assignment_submission(), vaibo_assignment_status(uuid, uuid),
  vaibo_assignment_for_teacher(uuid, uuid, text),
  assignment_create(uuid, uuid, text, text, timestamptz, text, uuid),
  assignment_update(uuid, uuid, text, text, timestamptz, text, uuid),
  assignment_delete(uuid, uuid), assignment_grade(uuid, uuid, uuid, text, text),
  assignment_submit(uuid, uuid, text, text, uuid), assignment_unsubmit(uuid, uuid),
  vaibo_send_assignment_reminders(timestamptz), notifications_mark_read(uuid, bigint[]),
  vaibo_classroom_upsert(uuid, text, jsonb), guard_report_target(), moderate_report(uuid, uuid, text),
  attachment_in_use(uuid), attachment_visible(uuid, uuid)
  from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on assignments, assignment_submissions, assignment_submit_log, notifications,
               classroom_tokens, classroom_links from anon, authenticated';
    execute 'revoke all on sequence assignment_submit_log_id_seq, notifications_id_seq from anon, authenticated';
    execute 'revoke execute on function vaibo_classroom_upsert(uuid, text, jsonb),
               vaibo_send_assignment_reminders(timestamptz) from anon, authenticated';
  end if;
end $$;

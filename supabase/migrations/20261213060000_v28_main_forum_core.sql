-- v28: viens galvenais forums (BACKLOG punkts 29). Darbojas gan Supabase, gan tīrā PostgreSQL 16.
-- Politikas, tiesības un rpc_*: 20261213060100_v28_main_forum_rls.sql.
--   1. club_tags: grupas birka. Līdz 3 vienai grupai, galvenajai grupai birku nav (trigeris).
--   2. post_club_tags: tēmas grupu birkas, līdz 3 tēmai (trigeris). Raksta tikai funkcijas.
--   3. vaibo_set_post_club_tags, vaibo_create_club_tag: lietotājs ir parametrs (lokāli auth.uid() nav), rpc_* rls failā.
--   4. Jaunai grupai foruma kanāla vairs nav, ir grupas birka. Galvenā grupa savu foruma kanālu patur.
--   5. Tēmu var likt vai pārvietot tikai galvenās grupas foruma kanālā. Foruma kanālu var veidot tikai galvenajā grupā.
--   6. vaibo_move_forum_to_main: esošās tēmas uz galveno forumu ar grupas birku. Privātas grupas ne-demo tēma
--      tiek pārcelta izdzēsta (deleted_at), lai tā netiktu publicēta. Pēc tam ne-galveno grupu foruma kanāli tiek dzēsti.
--      Pielikuma ceļš Storage satur grupas id (attachments CHECK uz path), tāpēc publicējamu tēmu ar pielikumu
--      SQL pārcelt nevar: funkcija tad atsaka. 13.12. Supabase tādu tēmu ir 0.
--   7. Skats public_posts ar club_tags un club_tag_slugs beigās. Jauns skats public_club_tags.
--   8. delete_demo_data dzēš arī demo birkas.

-- ============================================================
-- 1. Grupu birkas
-- ============================================================
create table if not exists club_tags (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references clubs(id) on delete cascade,
  slug        text not null unique check (slug ~ '^[a-z0-9-]{2,30}$'),
  name        text not null check (char_length(name) between 1 and 30 and char_length(btrim(name)) > 0),
  created_by  uuid references profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  is_demo     boolean not null default false
);
create index if not exists club_tags_club on club_tags (club_id);
alter table club_tags enable row level security;

create or replace function check_club_tag() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_max_per_club constant integer := 3;
  v_is_main boolean;
  v_count   integer;
begin
  -- Slēdzene uz grupu: divas vienlaicīgas birkas vienai grupai skaitās pēc kārtas.
  select is_main into v_is_main from clubs where id = new.club_id for no key update;
  if v_is_main then
    raise exception 'Galvenajai grupai grupu birku nav' using errcode = 'P0001';
  end if;
  select count(*) into v_count from club_tags where club_id = new.club_id and id <> new.id;
  if v_count >= c_max_per_club then
    raise exception 'Grupai var būt ne vairāk kā 3 birkas' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists club_tags_check on club_tags;
create trigger club_tags_check before insert or update of club_id on club_tags
  for each row execute function check_club_tag();

-- ============================================================
-- 2. Tēmu grupu birkas
-- ============================================================
create table if not exists post_club_tags (
  post_id     uuid not null references posts(id) on delete cascade,
  tag_id      uuid not null references club_tags(id) on delete cascade,
  created_by  uuid references profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (post_id, tag_id)
);
create index if not exists post_club_tags_tag on post_club_tags (tag_id);
alter table post_club_tags enable row level security;

create or replace function check_post_club_tag() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_max_per_post constant integer := 3;
  v_count integer;
begin
  -- for no key update: nekonfliktē ar ārējo atslēgu key share slēdzenēm (v27b).
  perform 1 from posts where id = new.post_id for no key update;
  select count(*) into v_count from post_club_tags where post_id = new.post_id and tag_id <> new.tag_id;
  if v_count >= c_max_per_post then
    raise exception 'Tēmai var būt ne vairāk kā 3 grupu birkas' using errcode = 'P0001';
  end if;
  return new;
end $$;

drop trigger if exists post_club_tags_check on post_club_tags;
create trigger post_club_tags_check before insert or update on post_club_tags
  for each row execute function check_post_club_tag();

-- ============================================================
-- 3. Funkcijas (pārlūkam rpc_* rls failā)
-- ============================================================
create or replace function vaibo_is_global_admin(p_user uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select is_global_admin from profiles where id = p_user), false)
$$;

-- Grupas noklusējuma birka: slug = grupas slug (līdz 30 zīmēm), name = grupas nosaukums (līdz 30 zīmēm).
-- Ja slug jau aizņemts, beigās 4 nejaušas zīmes.
create or replace function vaibo_create_default_club_tag(p_club uuid) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_max_len    constant integer := 30;
  c_suffix_len constant integer := 4;
  c      clubs;
  v_slug text;
  v_name text;
  v_id   uuid;
begin
  select * into c from clubs where id = p_club;
  if not found or c.is_main then
    return null;
  end if;
  v_slug := rtrim(left(c.slug, c_max_len), '-');
  if char_length(v_slug) < 2 then
    v_slug := 'grupa';
  end if;
  v_name := btrim(left(btrim(c.name), c_max_len));
  if v_name = '' then
    v_name := v_slug;
  end if;
  while exists (select 1 from club_tags where slug = v_slug) loop
    v_slug := rtrim(left(c.slug, c_max_len - c_suffix_len - 1), '-') || '-'
              || substr(md5(random()::text), 1, c_suffix_len);
  end loop;
  insert into club_tags (club_id, slug, name, created_by, is_demo)
  values (c.id, v_slug, v_name, c.created_by, c.is_demo)
  returning id into v_id;
  return v_id;
end $$;

create or replace function vaibo_create_club_tag(p_user uuid, p_club uuid, p_slug text, p_name text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_slug text := lower(btrim(coalesce(p_slug, '')));
  v_id   uuid;
begin
  if p_user is null then
    raise exception 'Vispirms ienāc' using errcode = 'P0001';
  end if;
  if not exists (select 1 from clubs where id = p_club) then
    raise exception 'Grupa nav atrasta' using errcode = 'P0001';
  end if;
  if not vaibo_is_global_admin(p_user)
     and not exists (select 1 from club_members where club_id = p_club and user_id = p_user and role = 'admin') then
    raise exception 'Birku var izveidot tikai grupas administrators' using errcode = 'P0001';
  end if;
  if v_slug !~ '^[a-z0-9-]{2,30}$' then
    raise exception 'Birkas adresē var būt 2 līdz 30 mazie latīņu burti, cipari vai domuzīmes' using errcode = 'P0001';
  end if;
  if not vaibo_text_ok(v_name, 1, 30) then
    raise exception 'Birkas nosaukumā var būt 1 līdz 30 zīmes' using errcode = 'P0001';
  end if;
  if exists (select 1 from club_tags where slug = v_slug) then
    raise exception 'Tāda birka jau ir' using errcode = 'P0001';
  end if;
  insert into club_tags (club_id, slug, name, created_by)
  values (p_club, v_slug, v_name, p_user)
  returning id into v_id;
  return v_id;
end $$;

-- Aizstāj tēmas grupu birkas ar p_tags. Noņemt un pielikt var tikai tās grupas birku, kuras biedrs ir lietotājs
-- (vai globālais administrators). Citu grupu esošās birkas paliek.
create or replace function vaibo_set_post_club_tags(p_user uuid, p_post uuid, p_tags uuid[]) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_post  posts;
  v_admin boolean := vaibo_is_global_admin(p_user);
  v_tags  uuid[];
begin
  if p_user is null then
    raise exception 'Vispirms ienāc' using errcode = 'P0001';
  end if;
  select * into v_post from posts where id = p_post for no key update;
  if not found then
    raise exception 'Tēma nav atrasta' using errcode = 'P0001';
  end if;
  if v_post.deleted_at is not null then
    raise exception 'Izdzēstai tēmai birkas mainīt nevar' using errcode = 'P0001';
  end if;
  if v_post.author_id <> p_user and not v_admin then
    raise exception 'Birkas var mainīt tikai tēmas autors' using errcode = 'P0001';
  end if;

  v_tags := array(select distinct t from unnest(coalesce(p_tags, '{}'::uuid[])) as t where t is not null);
  if exists (select 1 from unnest(v_tags) as t where not exists (select 1 from club_tags where id = t)) then
    raise exception 'Birka nav atrasta' using errcode = 'P0001';
  end if;
  if not v_admin and exists (
       select 1 from club_tags ct
       where ct.id = any(v_tags)
         and not exists (select 1 from post_club_tags where post_id = p_post and tag_id = ct.id)
         and not exists (select 1 from club_members where club_id = ct.club_id and user_id = p_user)) then
    raise exception 'Grupas birku var pielikt tikai grupas biedrs' using errcode = 'P0001';
  end if;

  delete from post_club_tags pt
  using club_tags ct
  where pt.post_id = p_post and ct.id = pt.tag_id and not (pt.tag_id = any(v_tags))
    and (v_admin or exists (select 1 from club_members where club_id = ct.club_id and user_id = p_user));

  insert into post_club_tags (post_id, tag_id, created_by)
  select p_post, t, p_user from unnest(v_tags) as t
  on conflict (post_id, tag_id) do nothing;
end $$;

-- ============================================================
-- 4. Jauna grupa: čats, klasei uzdevumi, galvenajai grupai forums, pārējām grupas birka
-- ============================================================
create or replace function create_club_defaults() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  insert into channels (club_id, kind, slug, name, position)
  values (new.id, 'chat', 'cats', 'čats', 0)
  on conflict (club_id, slug) do nothing;

  if new.is_main then
    insert into channels (club_id, kind, slug, name, position)
    values (new.id, 'forum', 'forums', 'forums', 1)
    on conflict (club_id, slug) do nothing;
  else
    perform vaibo_create_default_club_tag(new.id);
  end if;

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

-- v22 funkcija plus: foruma kanāls tikai galvenajā grupā.
create or replace function guard_channel_kind() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.kind = 'assignments'
     and not exists (select 1 from clubs where id = new.club_id and kind = 'class') then
    raise exception 'Uzdevumu kanāls ir tikai klases grupā.' using errcode = 'P0001';
  end if;
  if new.kind = 'forum'
     and not exists (select 1 from clubs where id = new.club_id and is_main) then
    raise exception 'Forums ir tikai galvenajā grupā' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- ============================================================
-- 5. Tēma tikai galvenās grupas forumā
-- ============================================================
create or replace function set_post_channel() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_kind text;
  v_club uuid;
begin
  if not exists (select 1 from clubs where id = new.club_id and is_main) then
    raise exception 'Forums ir tikai galvenajā grupā' using errcode = 'P0001';
  end if;
  if new.channel_id is null then
    select id into new.channel_id from channels
    where club_id = new.club_id and kind = 'forum'
    order by position, created_at limit 1;
    if new.channel_id is null then
      raise exception 'Grupai nav foruma kanāla' using errcode = 'P0001';
    end if;
    return new;
  end if;

  select kind, club_id into v_kind, v_club from channels where id = new.channel_id;
  if v_kind is distinct from 'forum' or v_club is distinct from new.club_id then
    raise exception 'Forums ir tikai galvenajā grupā' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- ============================================================
-- 6. Pārcelšana uz galveno forumu
-- ============================================================
create or replace function vaibo_move_forum_to_main() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_main     uuid;
  v_forum    uuid;
  v_tags     integer := 0;
  v_links    integer;
  v_moved    integer;
  v_hidden   integer;
  v_channels integer;
  r          record;
begin
  select id into v_main from clubs where is_main;
  if v_main is null then
    return jsonb_build_object('club_tags', 0, 'post_club_tags', 0, 'posts', 0, 'hidden', 0, 'channels', 0);
  end if;
  select id into v_forum from channels where club_id = v_main and kind = 'forum' order by position, created_at limit 1;
  if v_forum is null then
    insert into channels (club_id, kind, slug, name, position)
    values (v_main, 'forum', 'forums', 'forums', 1)
    returning id into v_forum;
  end if;

  for r in select c.id from clubs c
           where not c.is_main and not exists (select 1 from club_tags t where t.club_id = c.id)
           order by c.created_at, c.slug loop
    perform vaibo_create_default_club_tag(r.id);
    v_tags := v_tags + 1;
  end loop;

  -- Publicējamas tēmas pielikums ir avota grupas Storage mapē (attachments CHECK uz path). Vispirms jāpārvieto fails.
  if exists (select 1 from posts p join clubs c on c.id = p.club_id
             where p.club_id <> v_main and p.attachment_id is not null
               and not (c.visibility = 'private' and not p.is_demo)) then
    raise exception 'Tēmai ar pielikumu vispirms jāpārvieto fails uz galvenās grupas mapi' using errcode = 'P0001';
  end if;

  insert into post_club_tags (post_id, tag_id)
  select p.id, (select t.id from club_tags t where t.club_id = p.club_id order by t.created_at, t.slug limit 1)
  from posts p
  where p.club_id <> v_main
  on conflict (post_id, tag_id) do nothing;
  get diagnostics v_links = row_count;

  select count(*) into v_hidden
  from posts p join clubs c on c.id = p.club_id
  where p.club_id <> v_main and c.visibility = 'private' and not p.is_demo and p.deleted_at is null;

  -- Izdzēstai tēmai v18 trigeris aizliedz mainīt grupu. Pārcelšanas laikā tas ir izslēgts.
  alter table posts disable trigger posts_guard_soft_delete;
  update posts p
     set club_id = v_main,
         channel_id = v_forum,
         deleted_at = case when c.visibility = 'private' and not p.is_demo and p.deleted_at is null
                           then now() else p.deleted_at end
    from clubs c
   where c.id = p.club_id and p.club_id <> v_main;
  get diagnostics v_moved = row_count;
  alter table posts enable trigger posts_guard_soft_delete;

  delete from channels where kind = 'forum' and club_id <> v_main;
  get diagnostics v_channels = row_count;

  return jsonb_build_object('club_tags', v_tags, 'post_club_tags', v_links, 'posts', v_moved,
                            'hidden', v_hidden, 'channels', v_channels);
end $$;

select vaibo_move_forum_to_main();

-- ============================================================
-- 7. Skati viesim
-- ============================================================
-- Kolonnas kā v18, beigās grupu birkas. Birkas krāsa ir tās grupas krāsa.
create or replace view public_posts as
select p.id, p.club_id, c.slug as club_slug, c.name as club_name, c.color as club_color,
       p.title, p.body, p.tags, p.score, a.username as author,
       (select count(*) from comments cm where cm.post_id = p.id and cm.deleted_at is null)::integer as reply_count,
       p.created_at, p.gif_id, p.attachment_id,
       coalesce((select jsonb_agg(jsonb_build_object('slug', t.slug, 'name', t.name, 'color', tc.color) order by t.slug)
                 from post_club_tags pt join club_tags t on t.id = pt.tag_id join clubs tc on tc.id = t.club_id
                 where pt.post_id = p.id), '[]'::jsonb) as club_tags,
       coalesce((select array_agg(t.slug order by t.slug)
                 from post_club_tags pt join club_tags t on t.id = pt.tag_id
                 where pt.post_id = p.id), '{}'::text[]) as club_tag_slugs
from posts p
join clubs c on c.id = p.club_id and c.visibility = 'public'
join profiles a on a.id = p.author_id
where p.deleted_at is null;

-- Privātas grupas birka redzama tikai tad, ja tai ir vismaz 1 publiska neizdzēsta tēma.
-- Citādi viesis uzzinātu privāto grupu nosaukumus.
drop view if exists public_club_tags;
create view public_club_tags as
select t.slug, t.name, c.slug as club_slug, c.name as club_name, c.color, n.post_count, t.club_id
from club_tags t
join clubs c on c.id = t.club_id
cross join lateral (
  select count(*)::integer as post_count
  from post_club_tags pt
  join posts p on p.id = pt.post_id and p.deleted_at is null
  join clubs pc on pc.id = p.club_id and pc.visibility = 'public'
  where pt.tag_id = t.id) n
where c.visibility = 'public' or n.post_count > 0;

-- ============================================================
-- 8. Demo dati
-- ============================================================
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
  v_club_tags   integer;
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
  delete from club_tags where is_demo; get diagnostics v_club_tags = row_count;
  delete from clubs    where is_demo; get diagnostics v_clubs    = row_count;
  delete from profiles where is_demo; get diagnostics v_profiles = row_count;

  return jsonb_build_object(
    'emoji_reactions', v_emoji,
    'messages', v_messages, 'comments', v_comments, 'posts', v_posts,
    'ships', v_ships, 'events', v_events,
    'assignment_submissions', v_submissions, 'assignments', v_assignments,
    'club_tags', v_club_tags, 'clubs', v_clubs, 'profiles', v_profiles);
end $$;

-- ============================================================
-- 9. Tiesības (pilnais saraksts rls failā)
-- ============================================================
revoke all on club_tags, post_club_tags, public_club_tags from public;
revoke execute on function
  check_club_tag(), check_post_club_tag(), vaibo_is_global_admin(uuid), vaibo_create_default_club_tag(uuid),
  vaibo_create_club_tag(uuid, uuid, text, text), vaibo_set_post_club_tags(uuid, uuid, uuid[]),
  vaibo_move_forum_to_main()
  from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on club_tags, post_club_tags from anon, authenticated';
    execute 'grant select on club_tags, post_club_tags to authenticated';
    execute 'revoke all on public_posts, public_club_tags from anon, authenticated';
    execute 'grant select on public_posts, public_club_tags to anon, authenticated';
    execute 'revoke execute on function
      check_club_tag(), check_post_club_tag(), vaibo_is_global_admin(uuid), vaibo_create_default_club_tag(uuid),
      vaibo_create_club_tag(uuid, uuid, text, text), vaibo_set_post_club_tags(uuid, uuid, uuid[]),
      vaibo_move_forum_to_main() from anon, authenticated';
  end if;
end $$;

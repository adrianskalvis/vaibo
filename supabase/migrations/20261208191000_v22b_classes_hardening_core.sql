-- v22b: klases pēc drošības audita (08.12. vakarā). Darbojas gan Supabase, gan tīrā PostgreSQL 16.
-- Tiesības: 20261208191100_v22b_classes_hardening_rls.sql. v22 failus nemaina (tie jau palaisti).
--   1. HIGH: iesnieguma teksts un skolotāja komentārs ir privāta saruna starp skolotāju un skolēnu. Tagad:
--      assignment_submissions.id (ziņojuma mērķis), reports.target_type 'submission'. Ziņot var iesniedzējs,
--      tās klases skolotāji un globālie administratori. Globālais administrators iesniegumus jau redz (v22 read_submissions).
--      "Noņemt" iesniegumu nedzēš (tas ir skolēna darbs): P0001, ziņojumu var noraidīt vai rīkoties ar bloķēšanu.
--      Skolotājs nevar vērtēt skolēnu, ja viens otru bloķējis (v19 vaibo_block_between).
--   2. MEDIUM: ja v22 rls fails nebūtu palaists, iekšējās funkcijas ar p_user Supabase būtu izsaucamas pārlūkam
--      (noklusējuma tiesības). Šī faila beigās tās atņem arī anon un authenticated, ja lomas ir.
--   3. LOW: skolotājs izveido ne vairāk kā 30 uzdevumus stundā. Classroom imports neskaitās.

-- ============================================================
-- 1. Iesnieguma ID ziņojumiem
-- ============================================================
alter table assignment_submissions add column if not exists id uuid not null default gen_random_uuid();
alter table assignment_submissions drop constraint if exists assignment_submissions_id_key;
alter table assignment_submissions add constraint assignment_submissions_id_key unique (id);

-- ============================================================
-- 2. Ziņot par iesniegumu
-- ============================================================
alter table reports drop constraint if exists reports_target_type_check;
alter table reports add constraint reports_target_type_check
  check (target_type in ('post', 'comment', 'profile', 'ship', 'message', 'assignment', 'submission'));

-- v22 funkcija plus 'submission'. Kļūda ir viena un tā pati, vai iesniegums neeksistē vai nav redzams.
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
  if new.target_type = 'submission' and not exists (
       select 1 from assignment_submissions sub join assignments s on s.id = sub.assignment_id
       where sub.id = new.target_id
         and (sub.user_id = new.reporter_id
              or vaibo_is_teacher(s.club_id, new.reporter_id)
              or vaibo_is_global_admin(new.reporter_id))) then
    raise exception 'Iesniegums nav atrasts.' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- v22 funkcija plus 'submission': "Noņemt" atsaka, "Noraidīt" strādā kā citiem.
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
  elsif r.target_type = 'submission' then
    raise exception 'Iesniegumu šeit noņemt nevar. Noraidi ziņojumu vai bloķē lietotāju.' using errcode = 'P0001';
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
-- 3. Vērtēšana starp bloķētiem lietotājiem
-- ============================================================
-- v22 funkcija plus bloķēšanas pārbaude pirms iesnieguma meklēšanas. Kļūda neatklāj, kurš kuru bloķējis.
create or replace function assignment_grade(p_user uuid, p_assignment uuid, p_student uuid, p_grade text, p_feedback text)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_grade    text := nullif(btrim(p_grade), '');
  v_feedback text := nullif(btrim(p_feedback), '');
begin
  perform vaibo_assignment_for_teacher(p_assignment, p_user, 'Vērtēt var tikai skolotājs.');
  if vaibo_block_between(p_user, p_student) then
    raise exception 'Šim skolēnam vērtējumu ierakstīt nevar.' using errcode = 'P0001';
  end if;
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
-- 4. Uzdevumu limits
-- ============================================================
create index if not exists assignments_created_by_created on assignments (created_by, created_at);

-- v22 funkcija plus 30 uzdevumi stundā vienam skolotājam (visās klasēs kopā). Profila rinda sakārto vienlaicīgus pieprasījumus.
create or replace function assignment_create(
  p_user uuid, p_club uuid, p_title text, p_description text, p_due_at timestamptz, p_link_url text, p_attachment uuid
) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_limit  constant integer  := 30;
  c_window constant interval := interval '1 hour';
  v_id     uuid;
begin
  if p_user is null or not vaibo_is_teacher(p_club, p_user) then
    raise exception 'Uzdevumus var veidot tikai skolotājs.' using errcode = '42501';
  end if;
  perform 1 from profiles where id = p_user for no key update;
  if (select count(*) from assignments
      where created_by = p_user and source = 'vaibo' and created_at > now() - c_window) >= c_limit then
    raise exception 'Pārāk daudz uzdevumu stundā. Pagaidi.' using errcode = 'P0001';
  end if;
  insert into assignments (club_id, title, description, due_at, link_url, attachment_id, created_by)
  values (p_club, p_title, nullif(p_description, ''), p_due_at, nullif(p_link_url, ''), p_attachment, p_user)
  returning id into v_id;
  return v_id;
end $$;

-- ============================================================
-- 5. Iekšējo funkciju tiesības (arī bez rls faila)
-- ============================================================
-- Visas v22 un v22b funkcijas, kas pieņem lietotāja ID vai raksta datus. Pārlūks tās sauc tikai caur rpc_* (rls fails).
revoke execute on function
  vaibo_is_teacher(uuid, uuid), assignment_club_id(uuid),
  vaibo_check_class_attachment(uuid, uuid, uuid), vaibo_attachment_cleared(uuid, uuid),
  guard_club_kind(), guard_channel_kind(), guard_assignment(), guard_assignment_submission(), guard_report_target(),
  vaibo_assignment_status(uuid, uuid), vaibo_assignment_for_teacher(uuid, uuid, text),
  assignment_create(uuid, uuid, text, text, timestamptz, text, uuid),
  assignment_update(uuid, uuid, text, text, timestamptz, text, uuid),
  assignment_delete(uuid, uuid), assignment_grade(uuid, uuid, uuid, text, text),
  assignment_submit(uuid, uuid, text, text, uuid), assignment_unsubmit(uuid, uuid),
  notifications_mark_read(uuid, bigint[]), vaibo_send_assignment_reminders(timestamptz),
  vaibo_classroom_upsert(uuid, text, jsonb), moderate_report(uuid, uuid, text),
  attachment_in_use(uuid), attachment_visible(uuid, uuid)
  from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute $q$revoke execute on function
      vaibo_is_teacher(uuid, uuid), assignment_club_id(uuid),
      vaibo_check_class_attachment(uuid, uuid, uuid), vaibo_attachment_cleared(uuid, uuid),
      guard_club_kind(), guard_channel_kind(), guard_assignment(), guard_assignment_submission(), guard_report_target(),
      vaibo_assignment_status(uuid, uuid), vaibo_assignment_for_teacher(uuid, uuid, text),
      assignment_create(uuid, uuid, text, text, timestamptz, text, uuid),
      assignment_update(uuid, uuid, text, text, timestamptz, text, uuid),
      assignment_delete(uuid, uuid), assignment_grade(uuid, uuid, uuid, text, text),
      assignment_submit(uuid, uuid, text, text, uuid), assignment_unsubmit(uuid, uuid),
      notifications_mark_read(uuid, bigint[]), vaibo_send_assignment_reminders(timestamptz),
      vaibo_classroom_upsert(uuid, text, jsonb), moderate_report(uuid, uuid, text),
      attachment_in_use(uuid), attachment_visible(uuid, uuid)
      from anon, authenticated$q$;
  end if;
end $$;

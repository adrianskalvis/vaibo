-- v22: klases un uzdevumi, tiesības. TIKAI Supabase (auth.uid(), lomas anon/authenticated/service_role, pg_cron).
-- Palaid pēc 20261208190000_v22_classes_core.sql. Atkārtota palaišana ir droša.
-- Supabase noklusējumā dod jaunām tabulām un funkcijām visas tiesības anon un authenticated. Šeit tās atņem
-- un dod tikai lasīšanu ar politiku. Rakstīšana tikai caur rpc_* (security definer, lietotājs = auth.uid()).

-- ============================================================
-- 1. Grupas veids
-- ============================================================
-- Veidu izvēlas izveidojot (v9 kolonnu tiesības plus kind). Mainīt nevar: update tiesību kolonnai kind nav, trigeris arī atsaka.
grant insert (kind) on clubs to authenticated;
grant select (kind) on clubs to anon, authenticated;

-- ============================================================
-- 2. Politiku palīgfunkcijas (atbild tikai par auth.uid())
-- ============================================================
create or replace function is_teacher(p_club uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select vaibo_is_teacher(p_club, auth.uid())
$$;

create or replace function is_assignment_teacher(p_assignment uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select vaibo_is_teacher(assignment_club_id(p_assignment), auth.uid())
$$;

-- ============================================================
-- 3. Tabulas
-- ============================================================
revoke all on assignments, assignment_submissions, assignment_submit_log, notifications,
  classroom_tokens, classroom_links from public, anon, authenticated;
revoke all on sequence assignment_submit_log_id_seq, notifications_id_seq from public, anon, authenticated;

alter table assignments            enable row level security;
alter table assignment_submissions enable row level security;
alter table assignment_submit_log  enable row level security;
alter table notifications          enable row level security;
alter table classroom_tokens       enable row level security;
alter table classroom_links        enable row level security;

grant select on assignments, assignment_submissions, notifications, classroom_links to authenticated;

-- Uzdevumus redz klases biedri un globālie administratori. Izdzēstos tikai skolotāji un globālie administratori.
drop policy if exists read_assignments on assignments;
create policy read_assignments on assignments for select to authenticated
  using ((is_member(club_id) or is_global_admin())
         and (deleted_at is null or is_teacher(club_id) or is_global_admin()));

-- Iesniegumu redz pats skolēns, klases skolotāji un globālie administratori. Klasesbiedrs neredz.
drop policy if exists read_submissions on assignment_submissions;
create policy read_submissions on assignment_submissions for select to authenticated
  using (user_id = auth.uid() or is_assignment_teacher(assignment_id) or is_global_admin());

drop policy if exists read_own_notifications on notifications;
create policy read_own_notifications on notifications for select to authenticated
  using (user_id = auth.uid());

-- Piesaisti redz skolotāji (kurss, pēdējā sinhronizācija, kļūda). Žetoni nav lasāmi nevienam pārlūkā.
drop policy if exists read_classroom_links on classroom_links;
create policy read_classroom_links on classroom_links for select to authenticated
  using (is_teacher(club_id) or is_global_admin());

-- ============================================================
-- 4. rpc_* pārlūkam
-- ============================================================
create or replace function rpc_create_assignment(
  p_club uuid, p_title text, p_description text default null, p_due_at timestamptz default null,
  p_link_url text default null, p_attachment uuid default null
) returns uuid
language sql security definer set search_path = public, pg_temp as $$
  select assignment_create(require_uid(), p_club, p_title, p_description, p_due_at, p_link_url, p_attachment)
$$;

-- Visi lauki tiek pārrakstīti: null notīra aprakstu, termiņu, saiti un failu.
create or replace function rpc_update_assignment(
  p_id uuid, p_title text, p_description text default null, p_due_at timestamptz default null,
  p_link_url text default null, p_attachment uuid default null
) returns void
language sql security definer set search_path = public, pg_temp as $$
  select assignment_update(require_uid(), p_id, p_title, p_description, p_due_at, p_link_url, p_attachment)
$$;

create or replace function rpc_delete_assignment(p_id uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  select assignment_delete(require_uid(), p_id)
$$;

create or replace function rpc_submit_assignment(
  p_assignment uuid, p_body text default null, p_link_url text default null, p_attachment uuid default null
) returns text
language sql security definer set search_path = public, pg_temp as $$
  select assignment_submit(require_uid(), p_assignment, p_body, p_link_url, p_attachment)
$$;

create or replace function rpc_unsubmit_assignment(p_assignment uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  select assignment_unsubmit(require_uid(), p_assignment)
$$;

create or replace function rpc_grade_submission(p_assignment uuid, p_user uuid, p_grade text, p_feedback text default null)
returns void
language sql security definer set search_path = public, pg_temp as $$
  select assignment_grade(require_uid(), p_assignment, p_user, p_grade, p_feedback)
$$;

create or replace function rpc_mark_notifications_read(p_ids bigint[] default null) returns integer
language sql security definer set search_path = public, pg_temp as $$
  select notifications_mark_read(require_uid(), p_ids)
$$;

-- ============================================================
-- 5. Funkciju tiesības
-- ============================================================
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
  vaibo_classroom_upsert(uuid, text, jsonb), vaibo_clean_text(text, integer, boolean),
  guard_report_target(), moderate_report(uuid, uuid, text),
  attachment_in_use(uuid), attachment_visible(uuid, uuid)
  from public, anon, authenticated;

revoke execute on function is_teacher(uuid), is_assignment_teacher(uuid) from public, anon;
grant execute on function is_teacher(uuid), is_assignment_teacher(uuid) to authenticated;

revoke execute on function
  rpc_create_assignment(uuid, text, text, timestamptz, text, uuid),
  rpc_update_assignment(uuid, text, text, timestamptz, text, uuid),
  rpc_delete_assignment(uuid), rpc_submit_assignment(uuid, text, text, uuid),
  rpc_unsubmit_assignment(uuid), rpc_grade_submission(uuid, uuid, text, text),
  rpc_mark_notifications_read(bigint[])
  from public, anon;
grant execute on function
  rpc_create_assignment(uuid, text, text, timestamptz, text, uuid),
  rpc_update_assignment(uuid, text, text, timestamptz, text, uuid),
  rpc_delete_assignment(uuid), rpc_submit_assignment(uuid, text, text, uuid),
  rpc_unsubmit_assignment(uuid), rpc_grade_submission(uuid, uuid, text, text),
  rpc_mark_notifications_read(bigint[])
  to authenticated;

-- Serveris (service role): Classroom imports, žetoni, atgādinājumi ar roku.
grant execute on function vaibo_classroom_upsert(uuid, text, jsonb), vaibo_send_assignment_reminders(timestamptz)
  to service_role;
grant select, insert, update, delete on classroom_tokens, classroom_links to service_role;
grant select, insert, update, delete on assignments, assignment_submissions, notifications to service_role;
grant usage on sequence notifications_id_seq to service_role;

-- ============================================================
-- 6. pg_cron: atgādinājumi ik pēc 10 minūtēm
-- ============================================================
-- Lokālajā testu datubāzē pg_cron nav, tur grafiku izlaiž. Supabase (ir loma supabase_admin) bez pg_cron migrācija krīt.
do $$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    if exists (select 1 from pg_roles where rolname = 'supabase_admin') then
      raise exception 'pg_cron nav pieejams';
    end if;
    raise notice 'pg_cron nav pieejams, atgādinājumu grafiks izlaists';
    return;
  end if;
  execute 'create extension if not exists pg_cron with schema pg_catalog';
  execute $q$select cron.unschedule(jobid) from cron.job where jobname = 'vaibo-assignment-reminders'$q$;
  execute $q$select cron.schedule('vaibo-assignment-reminders', '*/10 * * * *',
                                  'select public.vaibo_send_assignment_reminders()')$q$;
end $$;

-- v18: mīkstās dzēšanas tiesības. TIKAI Supabase (auth.uid(), can_read_club un is_member no v2_rls,
-- is_global_admin no rls.sql, lomas anon/authenticated). Palaid pēc 20261208090000_v18_soft_delete_core.sql.
-- Atkārtota palaišana ir droša.

-- ============================================================
-- 1. Tiešas dzēšanas vairs nav
-- ============================================================
-- rls.sql: delete_post (autors vai grupas administrators), delete_comment (autors vai globālais administrators).
-- Tagad dzēš tikai rpc_delete_post un rpc_delete_comment, rinda paliek ar deleted_at.
drop policy if exists delete_post on posts;
drop policy if exists delete_comment on comments;
revoke delete on posts, comments from anon, authenticated;
-- deleted_at un deleted_by nav kolonnu tiesībās (v12b posts update: title, body, tags; v13 comments: tikai insert).
-- Tabulas līmeņa update tiesību nav, tāpēc jaunās kolonnas pārlūks nemaina.

-- ============================================================
-- 2. Lasīšana: izdzēsto redz tikai globālais administrators
-- ============================================================
-- Tēma redzama: grupu drīkst lasīt un tēma nav izdzēsta (vai lasa globālais administrators).
create or replace function can_read_post(p_post uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from posts p
                 where p.id = p_post and can_read_club(p.club_id)
                   and (p.deleted_at is null or is_global_admin()))
$$;

drop policy if exists read_posts on posts;
create policy read_posts on posts for select to authenticated
  using (can_read_club(club_id) and (deleted_at is null or is_global_admin()));

-- Izdzēstas tēmas atbildes arī nav redzamas.
drop policy if exists read_comments on comments;
create policy read_comments on comments for select to authenticated
  using (can_read_post(post_id) and (deleted_at is null or is_global_admin()));

drop policy if exists read_votes on votes;
create policy read_votes on votes for select to authenticated
  using (can_read_post(post_id));

-- v11 emoji_reaction_club plus: izdzēstas tēmas vai atbildes grupa ir null (izņemot globālo administratoru).
-- Tā read_emoji_reactions slēpj reakcijas, un add_emoji_reaction atsaka ar RLS pirms trigera.
create or replace function emoji_reaction_club(p_message uuid, p_post uuid, p_comment uuid) returns uuid
language sql stable security definer set search_path = public, pg_temp as $$
  select case when can_read_club(c.club_id) and (not c.deleted or is_global_admin()) then c.club_id end
  from (select case
          when p_message is not null then
            (select ch.club_id from messages m join channels ch on ch.id = m.channel_id where m.id = p_message)
          when p_post is not null then
            (select p.club_id from posts p where p.id = p_post)
          when p_comment is not null then
            (select p.club_id from comments cm join posts p on p.id = cm.post_id where cm.id = p_comment)
        end as club_id,
        case
          when p_post is not null then
            coalesce((select p.deleted_at is not null from posts p where p.id = p_post), false)
          when p_comment is not null then
            coalesce((select cm.deleted_at is not null or p.deleted_at is not null
                      from comments cm join posts p on p.id = cm.post_id where cm.id = p_comment), false)
          else false
        end as deleted) c
$$;

-- ============================================================
-- 3. rpc_* pārlūkam: lietotājs vienmēr ir auth.uid()
-- ============================================================
-- Atgriež deleted_at (atkārtoti: pirmās dzēšanas laiku). Kļūdas skat. soft_delete_post core failā.
create or replace function rpc_delete_post(p_post uuid) returns timestamptz
language sql security definer set search_path = public, pg_temp as $$
  select soft_delete_post(p_post, require_uid())
$$;

create or replace function rpc_delete_comment(p_comment uuid) returns timestamptz
language sql security definer set search_path = public, pg_temp as $$
  select soft_delete_comment(p_comment, require_uid())
$$;

-- p_action: 'remove' vai 'dismiss'. Atgriež jsonb (skat. moderate_report core failā).
create or replace function rpc_moderate_report(p_report uuid, p_action text) returns jsonb
language sql security definer set search_path = public, pg_temp as $$
  select moderate_report(p_report, require_uid(), p_action)
$$;

-- ============================================================
-- 4. Funkciju tiesības
-- ============================================================
revoke execute on function vaibo_is_global_admin(uuid), vaibo_is_club_moderator(uuid, uuid),
  vaibo_can_read_club(uuid, uuid), soft_delete_post(uuid, uuid), soft_delete_comment(uuid, uuid),
  moderate_report(uuid, uuid, text),
  guard_soft_delete(), guard_comment_target(), guard_vote_target(), check_emoji_reaction_after(),
  guard_attachment_link(), attachment_visible(uuid, uuid), attachment_gc_reason(uuid, interval, interval)
  from public, anon, authenticated;

-- Politiku palīgfunkcijas: pieslēgtam lietotājam jā, viesim nē (kā v2 can_read_club).
revoke execute on function can_read_post(uuid), emoji_reaction_club(uuid, uuid, uuid) from public, anon;
grant execute on function can_read_post(uuid), emoji_reaction_club(uuid, uuid, uuid) to authenticated;

revoke execute on function rpc_delete_post(uuid), rpc_delete_comment(uuid), rpc_moderate_report(uuid, text)
  from public, anon;
grant execute on function rpc_delete_post(uuid), rpc_delete_comment(uuid), rpc_moderate_report(uuid, text)
  to authenticated;

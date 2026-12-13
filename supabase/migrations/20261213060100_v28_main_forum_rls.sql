-- v28: galvenā foruma tiesības. TIKAI Supabase (auth.uid(), require_uid no v2_rls, lomas anon un authenticated).
-- Palaid pēc 20261213060000_v28_main_forum_core.sql. Atkārtota palaišana ir droša.
--   1. club_tags un post_club_tags: lasa ienācis lietotājs (forums ir publisks), raksta tikai rpc_*.
--   2. Viesis birkas redz tikai caur skatiem public_posts un public_club_tags.
--   3. rpc_set_post_club_tags un rpc_create_club_tag: lietotājs vienmēr ir auth.uid().

-- ============================================================
-- 1. Tabulas
-- ============================================================
alter table club_tags enable row level security;
alter table post_club_tags enable row level security;

drop policy if exists read_club_tags on club_tags;
create policy read_club_tags on club_tags for select to authenticated using (true);

drop policy if exists read_post_club_tags on post_club_tags;
create policy read_post_club_tags on post_club_tags for select to authenticated using (true);

-- Rakstīšanas politiku un tiesību nav: insert, update un delete pārlūkam atsaka ar 42501.
revoke all on club_tags, post_club_tags from public, anon, authenticated;
grant select on club_tags, post_club_tags to authenticated;

-- ============================================================
-- 2. Skati
-- ============================================================
revoke all on public_posts, public_club_tags from public, anon, authenticated;
grant select on public_posts, public_club_tags to anon, authenticated;

-- ============================================================
-- 3. rpc_*
-- ============================================================
create or replace function rpc_set_post_club_tags(p_post uuid, p_tags uuid[]) returns void
language sql security definer set search_path = public, pg_temp as $$
  select vaibo_set_post_club_tags(require_uid(), p_post, p_tags)
$$;

create or replace function rpc_create_club_tag(p_club uuid, p_slug text, p_name text) returns uuid
language sql security definer set search_path = public, pg_temp as $$
  select vaibo_create_club_tag(require_uid(), p_club, p_slug, p_name)
$$;

revoke execute on function rpc_set_post_club_tags(uuid, uuid[]), rpc_create_club_tag(uuid, text, text)
  from public, anon;
grant execute on function rpc_set_post_club_tags(uuid, uuid[]), rpc_create_club_tag(uuid, text, text)
  to authenticated;

revoke execute on function
  check_club_tag(), check_post_club_tag(), vaibo_is_global_admin(uuid), vaibo_create_default_club_tag(uuid),
  vaibo_create_club_tag(uuid, uuid, text, text), vaibo_set_post_club_tags(uuid, uuid, uuid[]),
  vaibo_move_forum_to_main()
  from public, anon, authenticated;

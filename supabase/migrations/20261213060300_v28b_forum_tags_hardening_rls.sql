-- v28b: grupu birku tiesības. TIKAI Supabase (can_read_club no v2_rls, can_read_post no v18_rls, lomas).
-- Palaid pēc 20261213060200_v28b_forum_tags_hardening_core.sql. Atkārtota palaišana ir droša.
--   1. club_tags: redz, ja grupu drīkst lasīt vai birka ir neizdzēstā publiskā tēmā. Privātas grupas birka bez tēmām
--      ne-biedram nav redzama.
--   2. club_tags.created_by pārlūkam nav lasāms (kolonnu tiesības kā v9 un v24).
--   3. post_club_tags: redz tikai tad, ja tēmu drīkst lasīt (izdzēstas tēmas saiti redz tikai globālais administrators).

drop policy if exists read_club_tags on club_tags;
create policy read_club_tags on club_tags for select to authenticated
  using (can_read_club(club_id) or vaibo_club_tag_has_public_post(id));

drop policy if exists read_post_club_tags on post_club_tags;
create policy read_post_club_tags on post_club_tags for select to authenticated
  using (can_read_post(post_id));

revoke all on club_tags from public, anon, authenticated;
grant select (id, club_id, slug, name, created_at, is_demo) on club_tags to authenticated;
revoke all on post_club_tags from public, anon, authenticated;
grant select (post_id, tag_id, created_at) on post_club_tags to authenticated;

revoke execute on function vaibo_club_tag_has_public_post(uuid) from public, anon;
grant execute on function vaibo_club_tag_has_public_post(uuid) to authenticated;
revoke execute on function vaibo_create_club_tag(uuid, uuid, text, text) from public, anon, authenticated;

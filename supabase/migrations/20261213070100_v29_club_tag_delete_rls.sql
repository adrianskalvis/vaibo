-- v29: grupas birkas dzēšana pārlūkam. TIKAI Supabase (require_uid, lomas).
-- Palaid pēc 20261213070000_v29_club_tag_delete_core.sql. Atkārtota palaišana ir droša.
--   rpc_delete_club_tag: lietotājs vienmēr ir auth.uid(). Tiešs delete no club_tags paliek liegts (v28b tiesības).

create or replace function rpc_delete_club_tag(p_tag uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  select vaibo_delete_club_tag(require_uid(), p_tag)
$$;

revoke execute on function rpc_delete_club_tag(uuid) from public, anon;
grant execute on function rpc_delete_club_tag(uuid) to authenticated;
revoke execute on function vaibo_delete_club_tag(uuid, uuid) from public, anon, authenticated;

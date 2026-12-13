-- v34: aizliegums ne-biedram pārlūkam. TIKAI Supabase (require_uid, lomas anon un authenticated).
-- Palaid pēc 20261213160000_v34_club_ban_texts_core.sql. Atkārtota palaišana ir droša.
--   1. rpc_club_ban(p_club, p_user): grupas kapteinis (klasē skolotājs) vai globālais aizliedz ienākt arī ne-biedram.
--      Lietotājs ir require_uid() kā v32 rpc_remove_club_member un rpc_club_unban.
--   2. Iekšējās v34 funkcijas ar p_user pārlūkam nav pieejamas.

create or replace function rpc_club_ban(p_club uuid, p_user uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  select vaibo_club_ban(require_uid(), p_club, p_user)
$$;

revoke execute on function rpc_club_ban(uuid, uuid) from public, anon;
grant execute on function rpc_club_ban(uuid, uuid) to authenticated;
revoke execute on function vaibo_club_leader_word(uuid, uuid, text), vaibo_club_ban_rate_check(uuid),
  vaibo_club_ban(uuid, uuid, uuid), vaibo_assert_not_banned(uuid, uuid), vaibo_remove_club_member(uuid, uuid, uuid, boolean),
  vaibo_club_unban(uuid, uuid, uuid), vaibo_club_bans(uuid, uuid), vaibo_club_invite(uuid, uuid)
  from public, anon, authenticated;

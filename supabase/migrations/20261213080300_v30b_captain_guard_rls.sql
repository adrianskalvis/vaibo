-- v30b: kapteiņu aizsardzība pārlūkam. TIKAI Supabase (require_uid, lomas).
-- Palaid pēc 20261213080200_v30b_captain_guard_core.sql. Atkārtota palaišana ir droša.
--   rpc_set_club_admin: tas pats paraksts kā v2, loģika vaibo_set_club_admin (dibinātāja noteikums).
--   Tiešs update club_members.role (politika set_role, v9 tiesības) iet caur guard_member_change ar to pašu noteikumu.

create or replace function rpc_set_club_admin(p_club uuid, p_user uuid, p_admin boolean) returns void
language sql security definer set search_path = public, pg_temp as $$
  select vaibo_set_club_admin(require_uid(), p_club, p_user, p_admin)
$$;

revoke execute on function rpc_set_club_admin(uuid, uuid, boolean) from public, anon;
grant execute on function rpc_set_club_admin(uuid, uuid, boolean) to authenticated;
revoke execute on function vaibo_can_demote_admin(uuid, uuid, uuid), vaibo_set_club_admin(uuid, uuid, uuid, boolean),
  vaibo_new_club_invite(uuid), vaibo_rotate_club_invite(uuid, uuid), vaibo_remove_club_member(uuid, uuid, uuid),
  guard_member_change(), guard_report_rate() from public, anon, authenticated;

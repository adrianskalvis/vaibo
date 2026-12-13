-- v32: bloķēšana un ielūguma kods pārlūkam. TIKAI Supabase (require_uid, is_club_admin, lomas anon un authenticated).
-- Palaid pēc 20261213100000_v32_club_bans_core.sql. Atkārtota palaišana ir droša.
--   1. club_bans: RLS ieslēgts. Lasa grupas kapteinis un globālais (read_club_bans), rakstīšanas tiesību pārlūkam nav.
--   2. rpc_remove_club_member(p_club, p_user, p_ban default false): vecais 2 parametru paraksts izmests, citādi
--      izsaukums ar 2 argumentiem būtu divdomīgs. Vecie izsaucēji ({p_club, p_user}) strādā ar noklusējumu.
--   3. rpc_club_unban, rpc_club_bans, rpc_club_invite (tikai kapteinis vai globālais).

alter table club_bans enable row level security;
revoke all on club_bans from public, anon, authenticated;
grant select on club_bans to authenticated;

drop policy if exists read_club_bans on club_bans;
create policy read_club_bans on club_bans for select to authenticated
  using (is_club_admin(club_id));

drop function if exists rpc_remove_club_member(uuid, uuid);
create or replace function rpc_remove_club_member(p_club uuid, p_user uuid, p_ban boolean default false) returns void
language sql security definer set search_path = public, pg_temp as $$
  select vaibo_remove_club_member(require_uid(), p_club, p_user, coalesce(p_ban, false))
$$;

create or replace function rpc_club_unban(p_club uuid, p_user uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  select vaibo_club_unban(require_uid(), p_club, p_user)
$$;

create or replace function rpc_club_bans(p_club uuid)
returns table (user_id uuid, username text, created_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select * from vaibo_club_bans(require_uid(), p_club)
$$;

-- v2 funkcija ar to pašu parakstu. Līdz šim kodu redzēja jebkurš biedrs.
create or replace function rpc_club_invite(p_club uuid) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select vaibo_club_invite(require_uid(), p_club)
$$;

revoke execute on function rpc_remove_club_member(uuid, uuid, boolean), rpc_club_unban(uuid, uuid),
  rpc_club_bans(uuid), rpc_club_invite(uuid) from public, anon;
grant execute on function rpc_remove_club_member(uuid, uuid, boolean), rpc_club_unban(uuid, uuid),
  rpc_club_bans(uuid), rpc_club_invite(uuid) to authenticated;
revoke execute on function vaibo_can_manage_members(uuid, uuid), vaibo_assert_not_banned(uuid, uuid),
  guard_club_ban_member(), guard_club_ban_request(), vaibo_remove_club_member(uuid, uuid, uuid, boolean),
  vaibo_remove_club_member(uuid, uuid, uuid), vaibo_club_unban(uuid, uuid, uuid), vaibo_club_bans(uuid, uuid),
  vaibo_club_invite(uuid, uuid) from public, anon, authenticated;

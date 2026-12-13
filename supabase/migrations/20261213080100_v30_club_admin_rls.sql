-- v30: grupas administratora iestatījumi pārlūkam. TIKAI Supabase (require_uid, is_club_admin, lomas).
-- Palaid pēc 20261213080000_v30_club_admin_core.sql. Atkārtota palaišana ir droša.
--   1. leave_club: tieši dzēst var tikai savu club_members rindu. Citu izņem tikai rpc_remove_club_member.
--      Līdz šim politika ļāva administratoram dzēst arī cita administratora rindu un apiet visas pārbaudes.
--   2. edit_club: tā pati nosacījuma rinda (is_club_admin(id)), tagad arī with check. Kolonnas ierobežo v9 tiesības
--      (name, description, color, visibility, interests), klasi tur privātu clubs_class_private, galveno clubs_main_public.
--   3. rpc_remove_club_member, rpc_rename_club_tag, rpc_rotate_club_invite: lietotājs vienmēr ir auth.uid().

drop policy if exists leave_club on club_members;
create policy leave_club on club_members for delete to authenticated
  using (user_id = auth.uid());

drop policy if exists edit_club on clubs;
create policy edit_club on clubs for update to authenticated
  using (is_club_admin(id))
  with check (is_club_admin(id));

create or replace function rpc_remove_club_member(p_club uuid, p_user uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  select vaibo_remove_club_member(require_uid(), p_club, p_user)
$$;

create or replace function rpc_rename_club_tag(p_tag uuid, p_name text) returns void
language sql security definer set search_path = public, pg_temp as $$
  select vaibo_rename_club_tag(require_uid(), p_tag, p_name)
$$;

create or replace function rpc_rotate_club_invite(p_club uuid) returns text
language sql security definer set search_path = public, pg_temp as $$
  select vaibo_rotate_club_invite(require_uid(), p_club)
$$;

revoke execute on function rpc_remove_club_member(uuid, uuid), rpc_rename_club_tag(uuid, text),
  rpc_rotate_club_invite(uuid) from public, anon;
grant execute on function rpc_remove_club_member(uuid, uuid), rpc_rename_club_tag(uuid, text),
  rpc_rotate_club_invite(uuid) to authenticated;
revoke execute on function vaibo_remove_club_member(uuid, uuid, uuid), vaibo_rename_club_tag(uuid, uuid, text),
  vaibo_create_club_tag(uuid, uuid, text, text), vaibo_rotate_club_invite(uuid, uuid) from public, anon, authenticated;

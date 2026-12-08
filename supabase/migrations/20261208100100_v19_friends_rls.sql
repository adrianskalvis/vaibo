-- v19: draugu un bloķēšanas tiesības. TIKAI Supabase (auth.uid(), lomas anon/authenticated).
-- Palaid pēc 20261208100000_v19_friends_core.sql. Atkārtota palaišana ir droša.
-- Raksta tikai rpc_friend_* un rpc_(un)block_user. Anon neredz neko.
-- friendships: dalībnieki redz savas rindas (pending un accepted). Citi redz tikai accepted, ja neviena puse nav bloķējusi skatītāju.
-- user_blocks: redz tikai bloķētājs.

-- ============================================================
-- 1. Tabulu tiesības un politikas
-- ============================================================
revoke all on friendships, user_blocks from public, anon, authenticated;
grant select on friendships, user_blocks to authenticated;

-- Politikas palīgs: atklāj tikai to, vai kāda no pusēm ir bloķējusi pašu izsaucēju.
-- is_blocked_by pārlūkam nav pieejama, citādi ar to varētu pārbaudīt jebkuru svešu pāri.
create or replace function vaibo_friendship_visible(p_requester uuid, p_addressee uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select auth.uid() is not null
     and not is_blocked_by(p_requester, auth.uid())
     and not is_blocked_by(p_addressee, auth.uid())
$$;

drop policy if exists friendships_select on friendships;
create policy friendships_select on friendships
  for select to authenticated
  using (
    requester_id = auth.uid() or addressee_id = auth.uid()
    or (status = 'accepted' and vaibo_friendship_visible(requester_id, addressee_id))
  );

drop policy if exists user_blocks_select_own on user_blocks;
create policy user_blocks_select_own on user_blocks
  for select to authenticated
  using (blocker_id = auth.uid());

-- ============================================================
-- 2. rpc
-- ============================================================
create or replace function rpc_friend_request(p_user uuid) returns text
language sql security definer set search_path = public, pg_temp as $$
  select friend_request(require_uid(), p_user)
$$;

create or replace function rpc_friend_respond(p_user uuid, p_accept boolean) returns void
language sql security definer set search_path = public, pg_temp as $$
  select friend_respond(require_uid(), p_user, p_accept)
$$;

create or replace function rpc_friend_remove(p_user uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  select friend_remove(require_uid(), p_user)
$$;

create or replace function rpc_block_user(p_user uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  select block_user(require_uid(), p_user)
$$;

create or replace function rpc_unblock_user(p_user uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  select unblock_user(require_uid(), p_user)
$$;

revoke execute on function is_blocked_by(uuid, uuid) from public, anon, authenticated;
revoke execute on function vaibo_block_between(uuid, uuid) from public, anon, authenticated;
revoke execute on function guard_friendship() from public, anon, authenticated;
revoke execute on function vaibo_lock_pair(uuid, uuid) from public, anon, authenticated;
revoke execute on function friend_request(uuid, uuid) from public, anon, authenticated;
revoke execute on function friend_respond(uuid, uuid, boolean) from public, anon, authenticated;
revoke execute on function friend_remove(uuid, uuid) from public, anon, authenticated;
revoke execute on function block_user(uuid, uuid) from public, anon, authenticated;
revoke execute on function unblock_user(uuid, uuid) from public, anon, authenticated;

revoke execute on function vaibo_friendship_visible(uuid, uuid) from public, anon;
grant execute on function vaibo_friendship_visible(uuid, uuid) to authenticated;

revoke execute on function rpc_friend_request(uuid) from public, anon;
revoke execute on function rpc_friend_respond(uuid, boolean) from public, anon;
revoke execute on function rpc_friend_remove(uuid) from public, anon;
revoke execute on function rpc_block_user(uuid) from public, anon;
revoke execute on function rpc_unblock_user(uuid) from public, anon;
grant execute on function rpc_friend_request(uuid) to authenticated;
grant execute on function rpc_friend_respond(uuid, boolean) to authenticated;
grant execute on function rpc_friend_remove(uuid) to authenticated;
grant execute on function rpc_block_user(uuid) to authenticated;
grant execute on function rpc_unblock_user(uuid) to authenticated;

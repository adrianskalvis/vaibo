-- v19b: draugu drošība, tiesības. TIKAI Supabase (auth.uid(), lomas anon/authenticated).
-- Palaid pēc 20261208100200_v19b_friends_hardening_core.sql. Atkārtota palaišana ir droša.
-- Politikas palīgs pārcelts uz shēmu private. PostgREST to neatklāj, tāpēc /rest/v1/rpc/vaibo_friendship_visible vairs nav.
-- Ar public versiju bloķētais varēja izsaukt (upuris, upuris) un uzzināt, ka upuris viņu bloķējis.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- Politika izpildās kā authenticated, tāpēc execute vajag. Ārpus politikas to izsaukt nevar: shēma nav API.
create or replace function private.vaibo_friendship_visible(p_requester uuid, p_addressee uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select auth.uid() is not null
     and not is_blocked_by(p_requester, auth.uid())
     and not is_blocked_by(p_addressee, auth.uid())
$$;
revoke execute on function private.vaibo_friendship_visible(uuid, uuid) from public, anon;
grant execute on function private.vaibo_friendship_visible(uuid, uuid) to authenticated;

drop policy if exists friendships_select on friendships;
create policy friendships_select on friendships
  for select to authenticated
  using (
    requester_id = auth.uid() or addressee_id = auth.uid()
    or (status = 'accepted' and private.vaibo_friendship_visible(requester_id, addressee_id))
  );

drop function if exists public.vaibo_friendship_visible(uuid, uuid);

-- Žurnāls: nekādu tiesību pārlūkam, RLS bez politikām.
revoke all on friend_request_log from public, anon, authenticated;
alter table friend_request_log enable row level security;

revoke execute on function vaibo_log_accept(uuid, uuid) from public, anon, authenticated;
revoke execute on function friend_request(uuid, uuid) from public, anon, authenticated;
revoke execute on function friend_respond(uuid, uuid, boolean) from public, anon, authenticated;

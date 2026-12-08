-- v19: draugi un bloķēšana (BACKLOG 9, cikls 22). Darbojas gan Supabase, gan tīrā PostgreSQL 16.
-- Tiesības, politikas un rpc_*: 20261208100100_v19_friends_rls.sql.
-- Pārim viena rinda (unikāls indekss pēc least/greatest). status pending vai accepted. Noraidīšana un atsaukšana rindu dzēš.
-- Bloķēšana dzēš draudzību, un kamēr bloks ir, jaunu rindu ielikt nevar (trigeris friendships_guard).
-- Demo dzēšanai is_demo nav vajadzīgs: rindas iet līdzi profilam (on delete cascade).

-- ============================================================
-- 1. Tabulas
-- ============================================================
create table if not exists friendships (
  requester_id uuid not null references profiles(id) on delete cascade,
  addressee_id uuid not null references profiles(id) on delete cascade,
  status       text not null check (status in ('pending', 'accepted')),
  created_at   timestamptz not null default now(),
  responded_at timestamptz,
  primary key (requester_id, addressee_id),
  constraint friendships_not_self check (requester_id <> addressee_id),
  constraint friendships_responded_ok check ((status = 'accepted') = (responded_at is not null))
);
create unique index if not exists friendships_pair_unique
  on friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index if not exists friendships_addressee on friendships (addressee_id);
create index if not exists friendships_requester_created on friendships (requester_id, created_at);
alter table friendships enable row level security;

create table if not exists user_blocks (
  blocker_id uuid not null references profiles(id) on delete cascade,
  blocked_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  constraint user_blocks_not_self check (blocker_id <> blocked_id)
);
create index if not exists user_blocks_blocked on user_blocks (blocked_id);
alter table user_blocks enable row level security;

-- ============================================================
-- 2. Palīgfunkcijas
-- ============================================================
-- true, ja p_owner ir bloķējis p_viewer. Pārlūkam to tieši saukt nevar (rls fails noņem tiesības).
create or replace function is_blocked_by(p_owner uuid, p_viewer uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from user_blocks where blocker_id = p_owner and blocked_id = p_viewer)
$$;

create or replace function vaibo_block_between(p_a uuid, p_b uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select is_blocked_by(p_a, p_b) or is_blocked_by(p_b, p_a)
$$;

-- Starp bloķētiem lietotājiem draudzības rindu ielikt nevar, arī ar servisa atslēgu.
create or replace function guard_friendship() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if vaibo_block_between(new.requester_id, new.addressee_id) then
    raise exception 'Lietotājs nav atrasts' using errcode = 'P0002';
  end if;
  return new;
end $$;

drop trigger if exists friendships_guard on friendships;
create trigger friendships_guard before insert or update on friendships
for each row execute function guard_friendship();

-- Abu profilu rindas bloķē id secībā: pāra darbības notiek pēc kārtas, divi pretēji pieprasījumi nevar abi ievietot.
-- Atgriež false, ja kāda profila nav.
create or replace function vaibo_lock_pair(p_a uuid, p_b uuid) returns boolean
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_found integer;
begin
  perform 1 from profiles where id in (p_a, p_b) order by id for no key update;
  get diagnostics v_found = row_count;
  return v_found = 2;
end $$;

-- ============================================================
-- 3. Darbības (p_me ir izsaucējs; rpc_* rls failā padod require_uid())
-- ============================================================
-- Kļūdas: 22023 sev, P0002 "Lietotājs nav atrasts" (arī bloka gadījumā, lai bloķētais to neuzzina), P0001 limits.
create or replace function friend_request(p_me uuid, p_user uuid) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_max_per_hour constant integer := 20;
  v_status text;
begin
  if p_me is null or p_user is null or p_me = p_user then
    raise exception 'Sev draugu pieprasījumu sūtīt nevar' using errcode = '22023';
  end if;
  if not vaibo_lock_pair(p_me, p_user) or vaibo_block_between(p_me, p_user) then
    raise exception 'Lietotājs nav atrasts' using errcode = 'P0002';
  end if;

  select status into v_status from friendships where requester_id = p_me and addressee_id = p_user;
  if found then
    return v_status;
  end if;

  select status into v_status from friendships where requester_id = p_user and addressee_id = p_me;
  if found then
    if v_status = 'pending' then
      update friendships set status = 'accepted', responded_at = now()
      where requester_id = p_user and addressee_id = p_me;
    end if;
    return 'accepted';
  end if;

  if (select count(*) from friendships
      where requester_id = p_me and created_at > now() - interval '1 hour') >= c_max_per_hour then
    raise exception 'Pārāk daudz draugu pieprasījumu. Pamēģini pēc stundas.' using errcode = 'P0001';
  end if;

  insert into friendships (requester_id, addressee_id, status) values (p_me, p_user, 'pending');
  return 'pending';
end $$;

-- p_user ir pieprasījuma sūtītājs, p_me adresāts. Apstiprina vai noraida (rinda tiek dzēsta).
create or replace function friend_respond(p_me uuid, p_user uuid, p_accept boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_accept is null then
    raise exception 'Atbilde ir jā vai nē' using errcode = '22023';
  end if;
  perform vaibo_lock_pair(p_me, p_user);
  if not exists (select 1 from friendships
                 where requester_id = p_user and addressee_id = p_me and status = 'pending') then
    raise exception 'Pieprasījums nav atrasts' using errcode = 'P0002';
  end if;
  if p_accept then
    update friendships set status = 'accepted', responded_at = now()
    where requester_id = p_user and addressee_id = p_me;
  else
    delete from friendships where requester_id = p_user and addressee_id = p_me;
  end if;
end $$;

-- Atdraudzēšana vai sava pieprasījuma atsaukšana. Ja rindas nav, nekas nenotiek.
create or replace function friend_remove(p_me uuid, p_user uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  delete from friendships
  where (requester_id = p_me and addressee_id = p_user) or (requester_id = p_user and addressee_id = p_me)
$$;

create or replace function block_user(p_me uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_me is null or p_user is null or p_me = p_user then
    raise exception 'Sevi bloķēt nevar' using errcode = '22023';
  end if;
  if not vaibo_lock_pair(p_me, p_user) then
    raise exception 'Lietotājs nav atrasts' using errcode = 'P0002';
  end if;
  perform friend_remove(p_me, p_user);
  insert into user_blocks (blocker_id, blocked_id) values (p_me, p_user) on conflict do nothing;
end $$;

create or replace function unblock_user(p_me uuid, p_user uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  delete from user_blocks where blocker_id = p_me and blocked_id = p_user
$$;

revoke execute on function is_blocked_by(uuid, uuid) from public;
revoke execute on function vaibo_block_between(uuid, uuid) from public;
revoke execute on function guard_friendship() from public;
revoke execute on function vaibo_lock_pair(uuid, uuid) from public;
revoke execute on function friend_request(uuid, uuid) from public;
revoke execute on function friend_respond(uuid, uuid, boolean) from public;
revoke execute on function friend_remove(uuid, uuid) from public;
revoke execute on function block_user(uuid, uuid) from public;
revoke execute on function unblock_user(uuid, uuid) from public;

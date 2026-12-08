-- v19b: draugu drošība (audits pēc v19). Darbojas gan Supabase, gan tīrā PostgreSQL 16.
-- Tiesības un politikas: 20261208100300_v19b_friends_hardening_rls.sql.
-- 1. Ja adresāts ir bloķējis sūtītāju, friend_request atgriež 'pending' un neko neieliek (izskatās kā vēlāka noraidīšana).
--    Sūtītājs, kas pats bloķējis adresātu, saņem P0002 kā līdz šim. Nezināms lietotājs: P0002.
-- 2. Ātruma limits skaita friend_request_log, ne esošās rindas: sūtīšana un atsaukšana pēc kārtas limitu neapiet.
--    20 pieprasījumi stundā. Vienam un tam pašam adresātam pēc noraidīšanas vai atsaukšanas: reizi 24 stundās.
--    Apstiprināts pieprasījums (accepted_at) 24 stundu noteikumā neskaitās, stundas limitā skaitās.
--    Žurnāla rindas, kas vecākas par 2 dienām, friend_request dzēš pats (tikai izsaucēja rindas).
-- 3. Core funkcijām execute noņemts arī anon un authenticated (ja lomas ir).

-- ============================================================
-- 1. Pieprasījumu žurnāls (tikai servera pusē: bez tiesībām pārlūkam, RLS bez politikām)
-- ============================================================
create table if not exists friend_request_log (
  id           bigint generated always as identity primary key,
  requester_id uuid not null references profiles(id) on delete cascade,
  addressee_id uuid not null references profiles(id) on delete cascade,
  created_at   timestamptz not null default now(),
  -- Apstiprināts pieprasījums 24 stundu noteikumā neskaitās (pēc atdraudzēšanas vai bloka atcelšanas var sūtīt uzreiz).
  accepted_at  timestamptz
);
create index if not exists friend_request_log_requester_created on friend_request_log (requester_id, created_at);
create index if not exists friend_request_log_pair_created on friend_request_log (requester_id, addressee_id, created_at);
create index if not exists friend_request_log_addressee on friend_request_log (addressee_id);
alter table friend_request_log enable row level security;
revoke all on friend_request_log from public;

-- ============================================================
-- 2. friend_request ar žurnālu un klusu bloka gadījumu
-- ============================================================
create or replace function vaibo_log_accept(p_requester uuid, p_addressee uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  update friend_request_log set accepted_at = now()
  where requester_id = p_requester and addressee_id = p_addressee and accepted_at is null
$$;

-- Kļūdas: 22023 sev, P0002 "Lietotājs nav atrasts" (nezināms vai paša bloķēts), P0001 limiti.
create or replace function friend_request(p_me uuid, p_user uuid) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_max_per_hour constant integer := 20;
  c_pair_cooldown constant interval := interval '24 hours';
  c_log_keep constant interval := interval '2 days';
  v_status text;
begin
  if p_me is null or p_user is null or p_me = p_user then
    raise exception 'Sev draugu pieprasījumu sūtīt nevar' using errcode = '22023';
  end if;
  -- vaibo_lock_pair bloķē arī izsaucēja profilu, tāpēc viena sūtītāja limita pārbaudes notiek pēc kārtas.
  if not vaibo_lock_pair(p_me, p_user) or is_blocked_by(p_me, p_user) then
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
      perform vaibo_log_accept(p_user, p_me);
    end if;
    return 'accepted';
  end if;

  delete from friend_request_log where requester_id = p_me and created_at < now() - c_log_keep;

  if exists (select 1 from friend_request_log
             where requester_id = p_me and addressee_id = p_user and accepted_at is null
               and created_at > now() - c_pair_cooldown) then
    raise exception 'Šim cilvēkam pieprasījumu varēsi sūtīt rīt.' using errcode = 'P0001';
  end if;
  if (select count(*) from friend_request_log
      where requester_id = p_me and created_at > now() - interval '1 hour') >= c_max_per_hour then
    raise exception 'Pārāk daudz draugu pieprasījumu. Pamēģini pēc stundas.' using errcode = 'P0001';
  end if;

  insert into friend_request_log (requester_id, addressee_id) values (p_me, p_user);
  -- Adresāts ir bloķējis izsaucēju: atbilde kā parastam pieprasījumam, rinda netiek izveidota.
  if is_blocked_by(p_user, p_me) then
    return 'pending';
  end if;
  insert into friendships (requester_id, addressee_id, status) values (p_me, p_user, 'pending');
  return 'pending';
end $$;

-- Kā v19, plus vaibo_log_accept pēc apstiprināšanas.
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
    perform vaibo_log_accept(p_user, p_me);
  else
    delete from friendships where requester_id = p_user and addressee_id = p_me;
  end if;
end $$;

revoke execute on function vaibo_log_accept(uuid, uuid) from public;
revoke execute on function friend_request(uuid, uuid) from public;
revoke execute on function friend_respond(uuid, uuid, boolean) from public;

-- ============================================================
-- 3. anon un authenticated: bez tiesībām uz core funkcijām un žurnālu (Supabase tās dod pēc noklusējuma)
-- ============================================================
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on friend_request_log from anon, authenticated';
    execute 'revoke execute on function is_blocked_by(uuid, uuid) from anon, authenticated';
    execute 'revoke execute on function vaibo_block_between(uuid, uuid) from anon, authenticated';
    execute 'revoke execute on function guard_friendship() from anon, authenticated';
    execute 'revoke execute on function vaibo_lock_pair(uuid, uuid) from anon, authenticated';
    execute 'revoke execute on function vaibo_log_accept(uuid, uuid) from anon, authenticated';
    execute 'revoke execute on function friend_request(uuid, uuid) from anon, authenticated';
    execute 'revoke execute on function friend_respond(uuid, uuid, boolean) from anon, authenticated';
    execute 'revoke execute on function friend_remove(uuid, uuid) from anon, authenticated';
    execute 'revoke execute on function block_user(uuid, uuid) from anon, authenticated';
    execute 'revoke execute on function unblock_user(uuid, uuid) from anon, authenticated';
  end if;
end $$;

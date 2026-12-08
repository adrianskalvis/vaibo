-- v20b: projektu limits pēc drošības audita (cikls 1, 08.12. vakarā).
--   1. BEFORE trigeris izpildās pirms RLS WITH CHECK. Ar svešu user_id lietotājs dabūja P0001 vai 42501 un tā uzzināja,
--      vai cits cilvēks šodien iesniedzis 3 projektus. Tagad trigeris svešu user_id atsaka ar 42501 pirms skaitīšanas.
--      Lietotāju ņem no JWT (request.jwt.claim.sub vai request.jwt.claims), jo lokālajā testu datubāzē auth.uid() nav.
--      Bez JWT (serveris, demo skripti, pg) pārbaude neattiecas.
--   2. search_path ar pg_temp beigās, lai pagaidu tabula nevar aizēnot ships.
--   3. Teksts bez dzimtes: "Šodien jau ir iesniegti 3 projekti."

create or replace function vaibo_ship_daily_limit() returns integer
language sql immutable set search_path = public, pg_temp as $$
  select 3
$$;

create or replace function vaibo_repo_key(p_url text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select regexp_replace(lower(p_url), '(\.git)?/*$', '')
$$;

create or replace function vaibo_ships_today(p_user uuid) returns integer
language sql stable set search_path = public, pg_temp as $$
  select count(*)::integer
  from ships
  where user_id = p_user
    and not is_demo
    and created_at >= (vaibo_today()::timestamp at time zone 'Europe/Riga')
$$;

create or replace function vaibo_jwt_sub() returns uuid
language sql stable set search_path = public, pg_temp as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'
  )::uuid
$$;

create or replace function ships_guard_insert() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_sub uuid := vaibo_jwt_sub();
begin
  if v_sub is not null and new.user_id is distinct from v_sub then
    raise exception 'Projektu var iesniegt tikai savā vārdā' using errcode = '42501';
  end if;
  if new.is_demo then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('vaibo_ships:' || new.user_id::text, 0));
  if vaibo_ships_today(new.user_id) >= vaibo_ship_daily_limit() then
    raise exception 'Šodien jau ir iesniegti % projekti. Nākamo varēsi iesniegt rīt.', vaibo_ship_daily_limit()
      using errcode = 'P0001', hint = 'ship_daily_limit';
  end if;
  return new;
end $$;

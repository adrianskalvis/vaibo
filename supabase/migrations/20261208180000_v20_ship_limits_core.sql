-- v20: projektu iesniegšanas noteikumi (BACKLOG punkts 23, Adriana lēmums 08.12. 09:10).
--   1. Viens lietotājs vienā Rīgas dienā (vaibo_today) iesniedz ne vairāk kā 3 projektus. Skaitās visi iesniegumi,
--      arī noraidītie. Demo rindas (is_demo, pārlūks tās ielikt nevar) limitā neskaitās.
--   2. Viens un tas pats repo_url no viena lietotāja tikai vienreiz. Salīdzina bez lielajiem burtiem un bez galotnes
--      .git, jo GitHub adreses nav reģistrjutīgas un .../projekts.git ved uz to pašu repozitoriju.
-- Divi vienlaicīgi iesniegumi nepārsniedz limitu: trigeris ņem lietotāja konsultatīvo slēdzeni līdz transakcijas beigām.
-- Dublikātu tver unikāls indekss (23505 ships_user_repo_unique). Tas strādā pēc CHECK pārbaudēm, tāpēc slikta adrese
-- joprojām atbild ar 23514.

create or replace function vaibo_ship_daily_limit() returns integer
language sql immutable set search_path = public as $$
  select 3
$$;

create or replace function vaibo_repo_key(p_url text) returns text
language sql immutable set search_path = public as $$
  select regexp_replace(lower(p_url), '(\.git)?/*$', '')
$$;

create unique index if not exists ships_user_repo_unique on ships (user_id, vaibo_repo_key(repo_url));
create index if not exists ships_user_created_idx on ships (user_id, created_at);

-- Cik projektu lietotājs iesniedzis šodien pēc Rīgas laika.
create or replace function vaibo_ships_today(p_user uuid) returns integer
language sql stable set search_path = public as $$
  select count(*)::integer
  from ships
  where user_id = p_user
    and not is_demo
    and created_at >= (vaibo_today()::timestamp at time zone 'Europe/Riga')
$$;

create or replace function ships_guard_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.is_demo then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended('vaibo_ships:' || new.user_id::text, 0));
  if vaibo_ships_today(new.user_id) >= vaibo_ship_daily_limit() then
    raise exception 'Šodien jau esi iesniedzis % projektus. Nākamo varēsi iesniegt rīt.', vaibo_ship_daily_limit()
      using errcode = 'P0001', hint = 'ship_daily_limit';
  end if;
  return new;
end $$;

drop trigger if exists ships_guard_insert on ships;
create trigger ships_guard_insert before insert on ships
  for each row execute function ships_guard_insert();

-- v20: projektu limiti, tiesības. TIKAI Supabase (auth.uid(), lomas anon/authenticated).
-- Palaid pēc 20261208180000_v20_ship_limits_core.sql. Atkārtota palaišana ir droša.
-- Forma rāda, cik projektu šodien vēl var iesniegt. Svešu skaitu uzzināt nevar: rpc skaita tikai auth.uid().

create or replace function rpc_ships_left_today() returns integer
language sql stable security definer set search_path = public as $$
  select greatest(0, vaibo_ship_daily_limit() - vaibo_ships_today(require_uid()))
$$;

revoke execute on function rpc_ships_left_today() from public, anon;
grant execute on function rpc_ships_left_today() to authenticated;

-- Palīgi tikai trigerim un rpc. Ar vaibo_ships_today(svešs ID) varētu uzzināt cita cilvēka aktivitāti.
revoke execute on function vaibo_ships_today(uuid) from public, anon, authenticated;
revoke execute on function ships_guard_insert() from public, anon, authenticated;

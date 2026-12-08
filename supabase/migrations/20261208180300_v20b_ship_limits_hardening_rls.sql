-- v20b: projektu limits pēc audita, tiesības. TIKAI Supabase. Palaid pēc v20b core. Atkārtota palaišana ir droša.
-- rpc ar pg_temp search_path. Palīgi bez datiem (limita skaitlis, JWT lietotājs) pārlūkam nav vajadzīgi.
-- vaibo_repo_key paliek izsaucama: tā ir tīra funkcija bez datiem, un to izmanto unikālais indekss.

create or replace function rpc_ships_left_today() returns integer
language sql stable security definer set search_path = public, pg_temp as $$
  select greatest(0, vaibo_ship_daily_limit() - vaibo_ships_today(require_uid()))
$$;

revoke execute on function rpc_ships_left_today() from public, anon;
grant execute on function rpc_ships_left_today() to authenticated;
revoke execute on function vaibo_ship_daily_limit() from public, anon, authenticated;
revoke execute on function vaibo_jwt_sub() from public, anon, authenticated;
revoke execute on function vaibo_ships_today(uuid) from public, anon, authenticated;

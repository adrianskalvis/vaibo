-- v23: rpc_xp_total tiesības. TIKAI Supabase (lomas anon/authenticated).
-- Palaid pēc 20261213010000_v23_xp_total_rpc_core.sql. Atkārtota palaišana ir droša.
-- xp_total paliek service_role funkcija: rinda atkārto v2 aizliegumu, lai tas neaizmirstas.

revoke execute on function rpc_xp_total(uuid) from public, anon;
grant execute on function rpc_xp_total(uuid) to authenticated;
revoke execute on function xp_total(uuid) from public, anon, authenticated;

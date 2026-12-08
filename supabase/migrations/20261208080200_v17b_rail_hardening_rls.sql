-- v17b: drošības audita zemie punkti grupu joslas kārtībai (cikls 20).
-- 1. security definer funkcijām pg_temp meklēšanas ceļa beigās, kā v16.
-- 2. Palīgfunkcijas datus nelasa, bet lietotājiem tās nav jāsauc.

alter function save_rail_layout(uuid, jsonb) set search_path = public, pg_temp;
alter function rpc_save_rail_layout(jsonb) set search_path = public, pg_temp;

revoke execute on function vaibo_jsonb_keys(jsonb) from public, anon, authenticated;
revoke execute on function vaibo_rail_layout_error(jsonb) from public, anon, authenticated;

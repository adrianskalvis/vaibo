-- v27: minūtes limita tiesības. TIKAI Supabase (lomas anon un authenticated).
-- Palaid pēc 20261213050000_v27_menu_rate_limit_core.sql. Atkārtota palaišana ir droša.
-- Žurnāls: nekādu tiesību pārlūkam, RLS bez politikām. Palīgfunkciju sauc tikai security definer trigeri.
revoke all on menu_action_log from public, anon, authenticated;
alter table menu_action_log enable row level security;

revoke execute on function vaibo_menu_rate_check(uuid, text, integer) from public, anon, authenticated;

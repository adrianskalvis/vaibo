-- v24: profiles kolonnu tiesības. TIKAI Supabase (lomas anon/authenticated).
-- Palaid pēc 20261213020000_v24_profile_columns_core.sql. Atkārtota palaišana ir droša.
-- Privātās kolonnas: discord_id, is_minor, last_quest_date, onboarded_at, theme. Tās lasa tikai rpc_me
-- (savu rindu) un servisa atslēga. Viesim profilu nav (politika tikai authenticated), tiesības arī ne.
-- INSERT un DELETE nav nevienai politikai, tiesības noņemtas, lai tās neparādās nejauši ar jaunu politiku.

revoke select, insert, delete, references, trigger, truncate on profiles from anon, authenticated;
grant select (id, username, avatar_url, is_global_admin, xp, streak, created_at, plus_until,
              interests, cover_bg, bio, is_demo) on profiles to authenticated;

revoke execute on function rpc_me() from public, anon;
grant execute on function rpc_me() to authenticated;

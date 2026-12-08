-- v17: grupu joslas izkārtojuma tiesības. TIKAI Supabase (auth.uid(), lomas anon/authenticated).
-- Palaid pēc 20261208080000_v17_rail_layout_core.sql. Atkārtota palaišana ir droša.
-- Lasa tikai īpašnieks. Raksta tikai rpc_save_rail_layout. Globālajam administratoram izkārtojums nav vajadzīgs.

-- ============================================================
-- 1. Tabulas tiesības
-- ============================================================
-- Supabase noklusējums dod anon un authenticated visas tiesības uz jaunām tabulām. Atstāj tikai select.
revoke all on rail_layouts from public, anon, authenticated;
grant select on rail_layouts to authenticated;

drop policy if exists rail_layouts_select_own on rail_layouts;
create policy rail_layouts_select_own on rail_layouts
  for select to authenticated
  using (user_id = auth.uid());

-- ============================================================
-- 2. Saglabāšana
-- ============================================================
create or replace function rpc_save_rail_layout(p_layout jsonb) returns void
language sql security definer set search_path = public as $$
  select save_rail_layout(require_uid(), p_layout)
$$;

revoke execute on function save_rail_layout(uuid, jsonb) from public, anon, authenticated;
revoke execute on function rpc_save_rail_layout(jsonb) from public, anon;
grant execute on function rpc_save_rail_layout(jsonb) to authenticated;

-- v31: Compilo fragmentu tiesības pārlūkam. TIKAI Supabase (auth.uid(), is_global_admin, lomas anon un authenticated).
-- Palaid pēc 20261213090000_v31_compilo_snippets_core.sql. Atkārtota palaišana ir droša.
--   1. Lasa: īpašnieks savus, ikviens (arī viesis) kopīgotos (is_shared), globālais administrators visus.
--   2. Raksta tikai īpašnieks savās rindās. Kolonnu tiesības: id, is_demo, created_at, updated_at pārlūks neliek;
--      user_id tikai izveidē (update tiesību nav, trigeris arī atsaka).

revoke all on compilo_snippets from public, anon, authenticated;
alter table compilo_snippets enable row level security;

grant select on compilo_snippets to anon, authenticated;
grant insert (user_id, language, title, code, stdin, is_shared) on compilo_snippets to authenticated;
grant update (language, title, code, stdin, is_shared) on compilo_snippets to authenticated;
grant delete on compilo_snippets to authenticated;

drop policy if exists read_shared_snippets on compilo_snippets;
create policy read_shared_snippets on compilo_snippets for select to anon, authenticated
  using (is_shared);

drop policy if exists read_own_snippets on compilo_snippets;
create policy read_own_snippets on compilo_snippets for select to authenticated
  using (user_id = auth.uid() or is_global_admin());

drop policy if exists insert_own_snippet on compilo_snippets;
create policy insert_own_snippet on compilo_snippets for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists update_own_snippet on compilo_snippets;
create policy update_own_snippet on compilo_snippets for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists delete_own_snippet on compilo_snippets;
create policy delete_own_snippet on compilo_snippets for delete to authenticated
  using (user_id = auth.uid());

revoke execute on function guard_compilo_snippet_insert(), guard_compilo_snippet_update() from public, anon, authenticated;

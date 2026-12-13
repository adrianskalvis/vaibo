-- v41: Compilo SQL līdz 3 datubāzēm katram lietotājam (BACKLOG 32, "Jauna datubāze"). TIKAI Supabase (auth.uid(), storage shēma).
-- Vietas main, db2, db3: faili <user_uuid>/main.tar.gz, <user_uuid>/db2.tar.gz, <user_uuid>/db3.tar.gz.
-- Spaiņa limits paliek 20 MB failam (v38), tāpēc vienam kontam ir ne vairāk kā 3 × 20 MB = 60 MB.
-- Politikas compilo_sql_* (v38) izsauc šo funkciju un netiek mainītas.
-- storage_gc_orphans (v38b) bāreni nosaka pēc split_part(name, '/', 1), tāpēc db2 un db3 tīra bez izmaiņām.
-- Atkārtota palaišana ir droša.

create or replace function compilo_sql_own_path(p_name text) returns boolean
language sql stable set search_path = '' as $$
  select auth.uid() is not null
    and p_name in (
      auth.uid()::text || '/main.tar.gz',
      auth.uid()::text || '/db2.tar.gz',
      auth.uid()::text || '/db3.tar.gz'
    )
$$;
revoke execute on function compilo_sql_own_path(text) from public, anon;
grant execute on function compilo_sql_own_path(text) to authenticated, service_role;

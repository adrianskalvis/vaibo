-- v38: Compilo SQL datubāzes mākoņa kopija (BACKLOG 32). TIKAI Supabase (auth.uid(), storage shēma).
-- Katram lietotājam viens fails <user_uuid>/main.tar.gz: PGlite dumpDataDir("gzip") momentuzņēmums.
-- Ar to SQL datubāze ir pieejama no cita datora. Atkārtota palaišana ir droša.

-- ============================================================
-- 1. Spainis
-- ============================================================
-- Privāts. Limits 20 MB: tukša datubāze ir ap 4,4 MB, mācību datubāze ar dažiem tūkstošiem rindu iekļaujas.
-- Tikai gzip tips, citu failu šajā spainī nevar ielikt.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('compilo-sql', 'compilo-sql', false, 20971520, array['application/gzip'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ============================================================
-- 2. Politikas: tikai savs viens fails
-- ============================================================
-- Ceļš ir precīzi <auth.uid()>/main.tar.gz. Citus nosaukumus savā mapē nevar ielikt,
-- tāpēc vienam kontam spainī ir ne vairāk kā 20 MB.
create or replace function compilo_sql_own_path(p_name text) returns boolean
language sql stable set search_path = public as $$
  select auth.uid() is not null and p_name = auth.uid()::text || '/main.tar.gz'
$$;

drop policy if exists compilo_sql_select on storage.objects;
drop policy if exists compilo_sql_insert on storage.objects;
drop policy if exists compilo_sql_update on storage.objects;
drop policy if exists compilo_sql_delete on storage.objects;

create policy compilo_sql_select on storage.objects for select to authenticated
  using (bucket_id = 'compilo-sql' and public.compilo_sql_own_path(name));
create policy compilo_sql_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'compilo-sql' and public.compilo_sql_own_path(name));
create policy compilo_sql_update on storage.objects for update to authenticated
  using (bucket_id = 'compilo-sql' and public.compilo_sql_own_path(name))
  with check (bucket_id = 'compilo-sql' and public.compilo_sql_own_path(name));
create policy compilo_sql_delete on storage.objects for delete to authenticated
  using (bucket_id = 'compilo-sql' and public.compilo_sql_own_path(name));

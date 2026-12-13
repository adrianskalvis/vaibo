-- v38b: Compilo SQL mākoņa kopijas tīrīšana un ceļa funkcijas nostiprināšana (drošības audits, cikls 11).
-- TIKAI Supabase (storage shēma). Palaid pēc v38. Atkārtota palaišana ir droša.

-- 1. Ceļa funkcija bez meklēšanas ceļa un bez izsaukšanas viesim (tā viesim atgrieztu tikai false).
create or replace function compilo_sql_own_path(p_name text) returns boolean
language sql stable set search_path = '' as $$
  select auth.uid() is not null and p_name = auth.uid()::text || '/main.tar.gz'
$$;
revoke execute on function compilo_sql_own_path(text) from public, anon;
grant execute on function compilo_sql_own_path(text) to authenticated, service_role;

-- 2. Storage tīrīšana: storage.objects nav saistīts ar auth.users, tāpēc pēc konta dzēšanas fails paliek.
-- compilo-sql objekts ir bārenis, ja mapes nosaukums nav esoša profila id.
create or replace function storage_gc_orphans(p_min_age interval default interval '24 hours')
returns table (bucket text, name text)
language sql stable security definer set search_path = public, storage, pg_temp as $$
  select o.bucket_id::text, o.name::text
  from storage.objects o
  where o.bucket_id = 'attachments'
    and o.created_at < now() - p_min_age
    and not exists (select 1 from public.attachments a where a.path = o.name)
  union all
  select o.bucket_id::text, o.name::text
  from storage.objects o
  where o.bucket_id = 'avatars'
    and o.created_at < now() - p_min_age
    and not exists (
      select 1 from public.profiles p
      where substring(p.avatar_url from '/storage/v1/object/public/avatars/(.+)$') = o.name
    )
  union all
  select o.bucket_id::text, o.name::text
  from storage.objects o
  where o.bucket_id = 'compilo-sql'
    and o.created_at < now() - p_min_age
    and not exists (select 1 from public.profiles p where p.id::text = split_part(o.name, '/', 1))
$$;

revoke execute on function storage_gc_orphans(interval) from public, anon, authenticated;
grant execute on function storage_gc_orphans(interval) to service_role;

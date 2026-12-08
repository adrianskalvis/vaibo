-- v16: Storage tīrīšana, 2. daļa. TIKAI Supabase (storage shēma, lomas anon/authenticated/service_role).
-- Palaid pēc 20261208070000_v16_storage_gc_core.sql. Atkārtota palaišana ir droša.
--
-- Objekti spainī, uz kuriem neviens vairs neatsaucas:
--   attachments: objekts bez rindas tabulā attachments. Rodas, kad dzēš grupu vai kontu (rinda iet ar cascade),
--                kad augšupielāde nav reģistrēta (registerAttachment netika izsaukts) un kad tīrīšana izdzēsa rindu,
--                bet objekta dzēšana neizdevās.
--   avatars:     objekts, kura publiskā adrese nav nevienā profiles.avatar_url. Rodas pēc konta dzēšanas
--                un pēc divām vienlaicīgām saglabāšanām.
-- Objektiem jābūt vismaz p_min_age veciem, lai nedzēstu augšupielādi, kas vēl tiek reģistrēta.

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
$$;

revoke execute on function storage_gc_orphans(interval) from public, anon, authenticated;
grant execute on function storage_gc_orphans(interval) to service_role;

revoke execute on function attachment_gc_reason(uuid, interval, interval) from public, anon, authenticated;
revoke execute on function attachments_gc_candidates(interval, interval) from public, anon, authenticated;
revoke execute on function attachments_gc_delete(interval, interval) from public, anon, authenticated;
grant execute on function attachments_gc_candidates(interval, interval) to service_role;
grant execute on function attachments_gc_delete(interval, interval) to service_role;

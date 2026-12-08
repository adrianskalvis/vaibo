-- v14: failu tiesības un Storage spainis. TIKAI Supabase (auth.uid(), storage shēma, lomas anon/authenticated).
-- Palaid pēc 20261208050000_v14_attachments_core.sql un v13. Atkārtota palaišana ir droša.

-- ============================================================
-- 1. Spainis
-- ============================================================
-- Privāts: failus atver tikai ar parakstītu saiti (createSignedUrl), ko izsniedz tikai tam, kam ļauj politika zemāk.
-- Limits un tipi ir arī Storage pusē, ne tikai lietotnē. SVG un HTML nav: tos pārlūks izpildītu.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('attachments', 'attachments', false, 10485760,
        array['image/png', 'image/jpeg', 'image/webp', 'image/gif',
              'application/pdf', 'text/plain', 'application/zip', 'application/json'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ============================================================
-- 2. Palīgfunkcijas politikām
-- ============================================================
-- Mapes daļa kā uuid vai null (nepareizs teksts nedrīkst gāzt politiku ar kļūdu).
create or replace function attachment_path_part(p_name text, p_part integer) returns uuid
language sql immutable set search_path = public as $$
  select case when split_part(p_name, '/', p_part) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then split_part(p_name, '/', p_part)::uuid end
$$;

-- Augšupielāde: tikai savā mapē, tikai grupā, kurā esi biedrs. Ne vairāk kā 20 failu 10 minūtēs,
-- 60 failu un 200 MB diennaktī (drošības audits cikls 7: bez dienas robežas viens konts varēja krāt 1,2 GB stundā).
create or replace function can_upload_attachment(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select auth.uid() is not null
     and p_name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{1,5}$'
     and attachment_path_part(p_name, 2) = auth.uid()
     and is_member(attachment_path_part(p_name, 1))
     and (select count(*) from storage.objects o
          where o.bucket_id = 'attachments' and o.owner_id = auth.uid()::text
            and o.created_at > now() - interval '10 minutes') < 20
     and (select count(*) from storage.objects o
          where o.bucket_id = 'attachments' and o.owner_id = auth.uid()::text
            and o.created_at > now() - interval '24 hours') < 60
     and (select coalesce(sum((o.metadata->>'size')::bigint), 0) from storage.objects o
          where o.bucket_id = 'attachments' and o.owner_id = auth.uid()::text
            and o.created_at > now() - interval '24 hours') < 200 * 1024 * 1024
$$;

-- Lasīšana: citu failu tikai tad, ja redzi ierakstu, kuram tas pievienots (attachment_visible).
-- Savu failu: kad serveris to pārbaudījis (ir attachments rinda). Nepārbaudītu tikai 15 minūtes pēc augšupielādes,
-- lai nepārbaudītu failu nevar izmantot kā bezmaksas failu hostingu ar ilgi derīgu saiti.
create or replace function can_read_attachment_object(p_name text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from attachments a where a.path = p_name and attachment_visible(a.id, auth.uid()))
      or (auth.uid() is not null and attachment_path_part(p_name, 2) = auth.uid()
          and exists (select 1 from storage.objects o where o.bucket_id = 'attachments' and o.name = p_name
                        and o.created_at > now() - interval '15 minutes'))
$$;

create or replace function can_read_attachment(p_attachment uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select attachment_visible(p_attachment, auth.uid())
$$;

revoke execute on function attachment_visible(uuid, uuid) from public, anon, authenticated;
revoke execute on function attachment_in_use(uuid) from public, anon, authenticated;
revoke execute on function guard_attachment_link() from public, anon, authenticated;
grant execute on function attachment_path_part(text, integer), can_upload_attachment(text),
  can_read_attachment_object(text), can_read_attachment(uuid) to anon, authenticated;

-- ============================================================
-- 3. Storage politikas
-- ============================================================
drop policy if exists attachments_upload on storage.objects;
create policy attachments_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'attachments' and can_upload_attachment(name));

drop policy if exists attachments_read on storage.objects;
create policy attachments_read on storage.objects for select to anon, authenticated
  using (bucket_id = 'attachments' and can_read_attachment_object(name));
-- Labot un dzēst objektus lietotājs nevar. To dara tikai serveris (service role).

-- ============================================================
-- 4. Tabula attachments
-- ============================================================
-- Rakstīšanas tiesību nav: rindu liek serveris pēc faila pārbaudes (lib/actions/files.ts).
revoke all on attachments from anon, authenticated;
grant select (id, club_id, path, file_name, mime_type, size_bytes, width, height) on attachments to anon, authenticated;
drop policy if exists read_attachments on attachments;
create policy read_attachments on attachments for select to anon, authenticated
  using (can_read_attachment(id));

-- ============================================================
-- 5. Ieraksti ar failu
-- ============================================================
-- messages: insert ir tabulas līmenī (ietver attachment_id). Update paliek (body, deleted_at).
-- comments: v13 kolonnu tiesības plus attachment_id. posts: v12b kolonnu tiesības plus attachment_id tikai pie izveides.
grant insert (attachment_id) on comments to authenticated;
grant insert (attachment_id) on posts to authenticated;

-- Skati viesim ar attachment_id beigās (create or replace drīkst tikai pievienot kolonnas beigās).
create or replace view public_posts as
select p.id, p.club_id, c.slug as club_slug, c.name as club_name, c.color as club_color,
       p.title, p.body, p.tags, p.score, a.username as author,
       (select count(*) from comments cm where cm.post_id = p.id)::integer as reply_count,
       p.created_at, p.gif_id, p.attachment_id
from posts p
join clubs c on c.id = p.club_id and c.visibility = 'public'
join profiles a on a.id = p.author_id;

create or replace view public_comments as
select cm.id, cm.post_id, cm.parent_id, a.username as author, cm.body, cm.created_at, cm.gif_id, cm.attachment_id
from comments cm
join posts p on p.id = cm.post_id
join clubs c on c.id = p.club_id and c.visibility = 'public'
join profiles a on a.id = cm.author_id;

revoke all on public_posts, public_comments from public, anon, authenticated;
grant select on public_posts, public_comments to anon, authenticated;

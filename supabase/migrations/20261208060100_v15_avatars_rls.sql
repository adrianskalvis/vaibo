-- v15: profila bildes tiesības un Storage spainis. TIKAI Supabase (auth.uid(), storage shēma, lomas anon/authenticated).
-- Palaid pēc 20261208060000_v15_avatars_core.sql. Atkārtota palaišana ir droša.

-- ============================================================
-- 1. Spainis avatars
-- ============================================================
-- Publisks: bildi rāda ar publisko adresi /storage/v1/object/public/avatars/<ceļš> bez politikas.
-- Rakstīt var tikai serveris ar service role pēc baitu pārbaudes (ceļš <user_uuid>/<uuid>.(webp|jpg|png)).
-- Lietotājam nav nevienas insert, update vai delete politikas uz storage.objects šim spainim.
-- Limits 2 MB un tikai rastra tipi arī Storage pusē. SVG nav: to pārlūks izpildītu.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ============================================================
-- 2. Uzlīme kā avatārs
-- ============================================================
-- profiles.avatar_url update tiesības authenticated nav (v13). Uzlīmi liek tikai šī funkcija.
create or replace function rpc_set_sticker_avatar(p_sticker uuid) returns text
language sql security definer set search_path = public as $$
  select set_sticker_avatar(require_uid(), p_sticker)
$$;

revoke execute on function set_sticker_avatar(uuid, uuid) from public, anon, authenticated;
revoke execute on function rpc_set_sticker_avatar(uuid) from public, anon;
grant execute on function rpc_set_sticker_avatar(uuid) to authenticated;

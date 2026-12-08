-- v15: profila bilde (BACKLOG 6, cikls 8, 08.12.).
-- Darbojas gan Supabase, gan tīrā PostgreSQL 16. Tiesības un spainis: 20261208060100_v15_avatars_rls.sql.
-- Avatārs ir viens no trim:
--   1. nodrošinātāja https saite (handle_new_user, v13);
--   2. augšupielādēta bilde spainī avatars: https saite, ko ieraksta tikai serveris ar service role;
--   3. sava uzlīme: relatīvs ceļš /stickers/<slug>.svg, ko ieraksta tikai set_sticker_avatar.

-- ============================================================
-- 1. CHECK: https saite vai uzlīmes ceļš
-- ============================================================
-- Uzlīmes ceļam nav ne "..", ne vaicājuma, ne slīpsvītras aiz /stickers/. Tikai a-z, 0-9, _ un -.
-- Vecais noteikums ir šī apakškopa, tāpēc esošie avatāri paliek derīgi.
alter table profiles drop constraint if exists profiles_avatar_url_https;
alter table profiles add constraint profiles_avatar_url_https
  check (avatar_url is null
         or vaibo_https_url_ok(avatar_url, 500)
         or avatar_url ~ '^/stickers/[a-z0-9][a-z0-9_-]{0,63}\.svg$');

-- ============================================================
-- 2. Uzlīme kā avatārs
-- ============================================================
-- Tikai uzlīme, kas lietotājam pieder (user_stickers). Rinda tiek bloķēta ar "for share",
-- lai vienlaicīga uzlīmes atņemšana nevar notikt starp pārbaudi un ierakstu.
-- Ceļš: stickers.image_path, ja tas atbilst CHECK šablonam, citādi /stickers/<slug>.svg.
-- Kļūdas: P0002 "Uzlīme nav atrasta" vai "Profils nav atrasts", 42501 "Tev nav šīs uzlīmes".
create or replace function set_sticker_avatar(p_user uuid, p_sticker uuid)
returns text
language plpgsql security definer set search_path = public as $$
declare
  c_sticker_path constant text := '^/stickers/[a-z0-9][a-z0-9_-]{0,63}\.svg$';
  v_slug  text;
  v_image text;
  v_path  text;
begin
  select slug, image_path into v_slug, v_image from stickers where id = p_sticker;
  if not found then
    raise exception 'Uzlīme nav atrasta' using errcode = 'P0002';
  end if;

  perform 1 from user_stickers where user_id = p_user and sticker_id = p_sticker for share;
  if not found then
    raise exception 'Tev nav šīs uzlīmes' using errcode = '42501';
  end if;

  v_path := case when v_image ~ c_sticker_path then v_image else '/stickers/' || v_slug || '.svg' end;

  update profiles set avatar_url = v_path where id = p_user;
  if not found then
    raise exception 'Profils nav atrasts' using errcode = 'P0002';
  end if;
  return v_path;
end $$;

revoke execute on function set_sticker_avatar(uuid, uuid) from public;

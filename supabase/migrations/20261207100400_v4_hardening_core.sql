-- v4: drošības audita labojumi (07.12.2026.).

-- 1. Vaibo+ vāka krāsas. Pārlūkam ir tiesības mainīt profiles.cover_bg tieši,
-- tāpēc pārbaude ir datubāzē, ne tikai servera darbībā.
-- Lietotāja pieprasījumā PostgREST uzliek request.jwt.claims ar lomu authenticated.
-- Skripti ar servisa atslēgu un SQL konsole šo pārbaudi neskar.
create or replace function guard_plus_cover() returns trigger
language plpgsql as $$
declare
  v_role text := nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role';
begin
  if new.cover_bg in ('oglis', 'plume')
     and new.cover_bg is distinct from old.cover_bg
     and v_role = 'authenticated'
     and not is_plus(new.id) then
    raise exception 'Šis vāka fons ir Vaibo+ biedriem';
  end if;
  return new;
end $$;

drop trigger if exists profiles_plus_cover on profiles;
create trigger profiles_plus_cover before update of cover_bg on profiles
  for each row execute function guard_plus_cover();

-- 2. Projekta demo saite tikai https (ShipCard to rāda kā saiti).
update ships set demo_url = null where demo_url is not null and demo_url !~ '^https://';
alter table ships drop constraint if exists ships_demo_url_https;
alter table ships add constraint ships_demo_url_https check (demo_url is null or demo_url ~ '^https://');

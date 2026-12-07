-- v7: segvārds jaunam lietotājam no Discord, GitHub vai Google datiem (BACKLOG punkts 2).
-- Izmaiņas pret v2:
--   1. GitHub un citi ar segvārdu: user_name vai preferred_username, kā līdz šim.
--   2. Discord: lauks name ir "segvārds#0". Diskriminatoru noņem, lai nav "adrians0".
--   3. Google segvārda nav, ir pilns vārds. Ņem tikai pirmo vārdu: uzvārds nepilngadīgajam
--      nekļūst publisks. "Jānis Bērziņš" kļūst par "janis" vai "janis-1a2b".
--   4. Avatārs no nodrošinātāja (avatar_url vai picture), kā līdz šim.
--   5. E-pasta daļu pirms @ vairs neņem: "vards.uzvards@gmail.com" atklātu uzvārdu.
--      Bez vārda segvārds ir "vaibo-xxxxxx", to var nomainīt profilā.
--   6. search_path paliek public: profiles trigeris (pievienošana galvenajai grupai) to manto un lieto club_members bez shēmas.
-- 08.12. pārbaudīts: OAuth lietotāju vēl nav (41 e-pasta konts), tāpēc v2 segvārdi ar uzvārdu nav jāpārdēvē.
-- Trigeris on_auth_user_created uz auth.users jau eksistē (rls.sql), mainās tikai funkcija.
-- Fails ir *_core: tas darbojas arī lokālajā PostgreSQL bez auth shēmas.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c_max_len    constant integer := 32;
  c_suffix_len constant integer := 5;      -- '-xxxx'
  c_max_tries  constant integer := 20;
  v_meta       jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_provider   text := new.raw_app_meta_data->>'provider';
  v_base       text;
  v_name       text;
  v_discord    text;
  v_tries      integer := 0;
  v_constraint text;
begin
  v_base := coalesce(
    nullif(trim(v_meta->>'user_name'), ''),
    nullif(trim(v_meta->>'preferred_username'), ''),
    case when v_provider = 'discord'
      then nullif(split_part(regexp_replace(trim(coalesce(v_meta->>'name', v_meta->>'full_name', '')), '#[0-9]+$', ''), ' ', 1), '')
    end,
    nullif(split_part(trim(coalesce(v_meta->>'full_name', v_meta->>'name', '')), ' ', 1), ''),
    '');
  v_base := lower(translate(v_base, 'āčēģīķļņšūžĀČĒĢĪĶĻŅŠŪŽ', 'acegiklnsuzacegiklnsuz'));
  v_base := regexp_replace(v_base, '\s+', '-', 'g');
  v_base := regexp_replace(v_base, '[^a-z0-9_.-]', '', 'g');
  if char_length(v_base) < 2 then
    v_base := 'vaibo-' || left(replace(new.id::text, '-', ''), 6);
  end if;
  v_name := left(v_base, c_max_len);

  if v_provider = 'discord' then
    v_discord := coalesce(v_meta->>'provider_id', v_meta->>'sub');
  end if;

  loop
    if exists (select 1 from public.profiles where username = v_name) then
      v_name := left(v_base, c_max_len - c_suffix_len) || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 4);
    end if;
    begin
      insert into public.profiles (id, discord_id, username, avatar_url)
      values (new.id, v_discord, v_name, coalesce(v_meta->>'avatar_url', v_meta->>'picture'))
      on conflict (id) do nothing;
      return new;
    exception when unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      v_tries := v_tries + 1;
      if v_tries >= c_max_tries then
        raise;
      elsif v_constraint = 'profiles_discord_id_key' then
        v_discord := null;               -- šis Discord konts jau piesaistīts citam profilam
      elsif v_constraint <> 'profiles_username_key' then
        raise;
      end if;
    end;
  end loop;
end $$;

revoke execute on function public.handle_new_user() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke execute on function public.handle_new_user() from anon, authenticated;
  end if;
end $$;

-- v13: ļauni ievaddati un ātruma limiti (BACKLOG K, cikls 6, 08.12.).
-- Darbojas gan Supabase, gan tīrā PostgreSQL 16. Tiesības: 20261208040100_v13_input_hardening_rls.sql.
-- Tiešs PostgREST pieprasījums apiet servera darbību (zod), tāpēc katrs garuma un zīmju noteikums ir arī šeit.
-- Tie paši noteikumi servera darbībās: lib/text-input.ts.

-- ============================================================
-- 1. Teksta pārbaude
-- ============================================================
-- Aizliegts visur: C0 un C1 vadības simboli (izņemot tab un rindas beigas vairāku rindu laukos), DEL,
-- bidi vadība (U+061C, U+200E, U+200F, U+202A..U+202E, U+2066..U+2069), U+200B, U+2060, U+FEFF.
-- Vienas rindas laukos aizliegts arī tab, \n, \r, U+2028 un U+2029.
-- Garums: kopā ne vairāk par p_max zīmēm, bez malu atstarpēm un neredzamajām aizpildes zīmēm vismaz p_min.
-- Tukšas zīmes malās: atstarpes, U+00A0, U+00AD, U+034F, U+115F, U+1160, U+180E, U+2000..U+200A, U+200C, U+200D,
-- U+2028, U+2029, U+202F, U+205F, U+2800, U+3000, U+3164, U+FFA0. Teksts tikai no tām nav "vismaz p_min".
create or replace function vaibo_text_ok(p text, p_min integer, p_max integer, p_multiline boolean default false)
returns boolean
language sql immutable parallel safe as $$
  select p is not null
     and char_length(p) <= p_max
     and p !~ '[\u0001-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u061C\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]'
     and (p_multiline or p !~ '[\u0009\u000A\u000D\u2028\u2029]')
     and char_length(regexp_replace(p, '^[\u0009\u000A\u000D\u0020\u00A0\u00AD\u034F\u115F\u1160\u180E\u2000-\u200A\u200C\u200D\u2028\u2029\u202F\u205F\u2800\u3000\u3164\uFFA0]+|[\u0009\u000A\u000D\u0020\u00A0\u00AD\u034F\u115F\u1160\u180E\u2000-\u200A\u200C\u200D\u2028\u2029\u202F\u205F\u2800\u3000\u3164\uFFA0]+$', '', 'g')) >= p_min
$$;

-- Saite: tikai https, bez atstarpēm, pēdiņām, < > ` \ un bez vaibo_text_ok aizliegtajām zīmēm.
-- Lieto profiles.avatar_url, ships.demo_url un handle_new_user (nederīgu avatāru neieraksta, konts tiek izveidots).
create or replace function vaibo_https_url_ok(p text, p_max integer)
returns boolean
language sql immutable parallel safe as $$
  select coalesce(p ~ '^https://[^[:space:]<>"''`\\]+$' and vaibo_text_ok(p, 0, p_max), false)
$$;

-- ============================================================
-- 2. Profili
-- ============================================================
-- Segvārds ir adresē /u/{segvārds}. handle_new_user (v7) veido tikai a-z, 0-9, _ . -.
-- Līdz šim CHECK skaitīja tikai garumu, un lietotājs ar tiešu PATCH varēja ielikt HTML, atstarpes, U+202E.
alter table profiles drop constraint if exists profiles_username_format;
alter table profiles add constraint profiles_username_format check (username ~ '^[a-z0-9_.-]{2,32}$');

alter table profiles drop constraint if exists profiles_bio_text;
alter table profiles add constraint profiles_bio_text check (bio is null or vaibo_text_ok(bio, 0, 160));

-- Avatārs nāk tikai no nodrošinātāja (handle_new_user). Tikai https bez atstarpēm un pēdiņām.
alter table profiles drop constraint if exists profiles_avatar_url_https;
alter table profiles add constraint profiles_avatar_url_https
  check (avatar_url is null or vaibo_https_url_ok(avatar_url, 500));

-- ============================================================
-- 3. Grupas un kanāli
-- ============================================================
alter table clubs drop constraint if exists clubs_name_text;
alter table clubs add constraint clubs_name_text check (vaibo_text_ok(name, 3, 40));
alter table clubs drop constraint if exists clubs_description_text;
alter table clubs add constraint clubs_description_text check (description is null or vaibo_text_ok(description, 0, 200));

alter table channels drop constraint if exists channels_name_text;
alter table channels add constraint channels_name_text check (vaibo_text_ok(name, 1, 30));

-- ============================================================
-- 4. Forums
-- ============================================================
-- Birkas no lib/forum-tags.ts, 1 līdz 3. Līdz šim tags bija jebkurš teksta masīvs.
alter table posts drop constraint if exists posts_title_text;
alter table posts add constraint posts_title_text check (vaibo_text_ok(title, 3, 140));
alter table posts drop constraint if exists posts_body_text;
alter table posts add constraint posts_body_text check (vaibo_text_ok(body, 10, 5000, true));
alter table posts drop constraint if exists posts_tags_allowed;
alter table posts add constraint posts_tags_allowed check (
  cardinality(tags) between 1 and 3
  and tags <@ array['jautājums', 'palīdzība', 'projekts', 'resursi', 'pasākumi', 'pārējais']::text[]
);

-- Tukšs teksts der tikai ar GIF (comments_has_content, v12).
alter table comments drop constraint if exists comments_body_text;
alter table comments add constraint comments_body_text check (vaibo_text_ok(body, 0, 3000, true));

-- ============================================================
-- 5. Pasākumi
-- ============================================================
alter table events drop constraint if exists events_title_text;
alter table events add constraint events_title_text check (vaibo_text_ok(title, 3, 100));
alter table events drop constraint if exists events_description_text;
alter table events add constraint events_description_text check (description is null or vaibo_text_ok(description, 0, 1000, true));
alter table events drop constraint if exists events_location_text;
alter table events add constraint events_location_text check (location is null or vaibo_text_ok(location, 2, 100));
alter table events drop constraint if exists events_seats_max;
alter table events add constraint events_seats_max check (seats <= 500);

-- ============================================================
-- 6. Projekti
-- ============================================================
-- repo_url: tikai https://github.com/{lietotājs}/{repozitorijs}, kā lib/actions/ships.ts.
-- Līdz šim derēja jebkas pēc "https://github.com/", arī atstarpes un pēdiņas.
alter table ships drop constraint if exists ships_title_text;
alter table ships add constraint ships_title_text check (vaibo_text_ok(title, 3, 80));
alter table ships drop constraint if exists ships_description_text;
alter table ships add constraint ships_description_text check (description is null or vaibo_text_ok(description, 0, 500, true));
alter table ships drop constraint if exists ships_repo_url_github;
alter table ships add constraint ships_repo_url_github
  check (char_length(repo_url) <= 200 and repo_url ~ '^https://github\.com/[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$');
alter table ships drop constraint if exists ships_demo_url_text;
alter table ships add constraint ships_demo_url_text
  check (demo_url is null or vaibo_https_url_ok(demo_url, 300));

-- ============================================================
-- 7. Ziņojumi
-- ============================================================
alter table reports drop constraint if exists reports_reason_text;
alter table reports add constraint reports_reason_text check (vaibo_text_ok(reason, 3, 500, true));

-- ============================================================
-- 8. Ātruma limiti: ziņojumi un jaunas grupas
-- ============================================================
-- Tikai lietotāja pieprasījumā (request.jwt.claims ar lomu authenticated, kā guard_plus_cover v4).
-- Servisa atslēga, demo skripti un SQL konsole limitu neskar.
-- Lietotāja profila rinda ar "for no key update" sakārto vienlaicīgus pieprasījumus (kā emoji limits v11).
create or replace function vaibo_is_user_request() returns boolean
language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role', '') = 'authenticated'
$$;

create or replace function guard_report_rate() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c_limit  constant integer  := 10;
  c_window constant interval := interval '1 hour';
begin
  if not vaibo_is_user_request() then
    return new;
  end if;
  -- reports.created_at bija ierakstāms no pārlūka. Ar vecu datumu limits neskaitītu ierakstu.
  new.created_at := now();
  perform 1 from profiles where id = new.reporter_id for no key update;
  if (select count(*) from reports
      where reporter_id = new.reporter_id and created_at > now() - c_window) >= c_limit then
    raise exception 'Pārāk daudz ziņojumu. Pamēģini pēc stundas.';
  end if;
  return new;
end $$;

drop trigger if exists reports_rate_limit on reports;
create trigger reports_rate_limit before insert on reports
  for each row execute function guard_report_rate();

create or replace function guard_club_rate() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c_limit  constant integer  := 5;
  c_window constant interval := interval '24 hours';
begin
  if not vaibo_is_user_request() or new.created_by is null then
    return new;
  end if;
  perform 1 from profiles where id = new.created_by for no key update;
  if (select count(*) from clubs
      where created_by = new.created_by and created_at > now() - c_window) >= c_limit then
    raise exception 'Vienā dienā var izveidot līdz 5 grupām. Pamēģini rīt.';
  end if;
  return new;
end $$;

drop trigger if exists clubs_rate_limit on clubs;
create trigger clubs_rate_limit before insert on clubs
  for each row execute function guard_club_rate();

revoke execute on function guard_report_rate() from public;
revoke execute on function guard_club_rate() from public;

-- ============================================================
-- 9. Biedru rindas: rpc_leave_club un rpc_set_club_admin noteikumi arī tiešam PostgREST pieprasījumam
-- ============================================================
-- Politika leave_club ļauj dzēst savu rindu, set_role ļauj adminam mainīt lomu. Līdz šim tieši pieprasījumi apgāja:
--   1. "No galvenās grupas iziet nevar" (DELETE savai rindai galvenajā grupā).
--   2. "Vispirms iecel citu administratoru" (pēdējais administrators iziet vai noņem sev lomu, grupā paliek biedri).
-- Tikai lietotāja pieprasījumā. Konta dzēšana (servisa atslēga) un grupas dzēšanas kaskāde netiek bloķētas.
create or replace function guard_member_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_main boolean;
begin
  if not vaibo_is_user_request() then
    return coalesce(new, old);
  end if;
  select is_main into v_main from clubs where id = old.club_id for update;
  if not found then
    return coalesce(new, old);
  end if;
  if tg_op = 'DELETE' and v_main then
    raise exception 'No galvenās grupas iziet nevar';
  end if;
  if not v_main
     and old.role = 'admin'
     and (tg_op = 'DELETE' or new.role <> 'admin')
     and not exists (select 1 from club_members
                     where club_id = old.club_id and role = 'admin' and user_id <> old.user_id)
     and exists (select 1 from club_members where club_id = old.club_id and user_id <> old.user_id) then
    raise exception 'Vispirms iecel citu administratoru';
  end if;
  return coalesce(new, old);
end $$;

drop trigger if exists club_members_guard_change on club_members;
create trigger club_members_guard_change before update of role or delete on club_members
  for each row execute function guard_member_change();

revoke execute on function guard_member_change() from public;

-- ============================================================
-- 10. Jauns lietotājs: avatārs atbilst profiles_avatar_url_https
-- ============================================================
-- Kā v7, tikai avatar_url iet caur vaibo_https_url_ok. Segvārds jau bija ^[a-z0-9_.-]{2,32}$.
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
  v_avatar     text := coalesce(v_meta->>'avatar_url', v_meta->>'picture');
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

  -- profiles_avatar_url_https: nederīgu nodrošinātāja avatāru neieraksta, citādi konts netiktu izveidots.
  if not vaibo_https_url_ok(v_avatar, 500) then
    v_avatar := null;
  end if;

  if v_provider = 'discord' then
    v_discord := coalesce(v_meta->>'provider_id', v_meta->>'sub');
  end if;

  loop
    if exists (select 1 from public.profiles where username = v_name) then
      v_name := left(v_base, c_max_len - c_suffix_len) || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 4);
    end if;
    begin
      insert into public.profiles (id, discord_id, username, avatar_url)
      values (new.id, v_discord, v_name, v_avatar)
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

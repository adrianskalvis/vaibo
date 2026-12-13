-- v30: grupas administratora iestatījumi (BACKLOG punkts 30). Darbojas gan Supabase, gan tīrā PostgreSQL 16.
-- Pārlūka rpc un politikas: 20261213080100_v30_club_admin_rls.sql. Atkārtota palaišana ir droša.
--   1. vaibo_remove_club_member: grupas administrators vai globālais izņem biedru. Galvenā grupa, sevi un administratoru
--      izņemt nevar. Grupas rinda tiek slēgta pirms pārbaudēm (for no key update kā v29).
--   2. vaibo_rename_club_tag: grupas birkas nosaukuma maiņa. Nosaukuma noteikumi kā vaibo_create_club_tag (v28b).
--      Nosaukums grupā ir unikāls bez reģistra (indekss club_tags_club_name_key, pārbaude arī izveidē).
--   3. reports.target_type 'club_tag'. Ziņot var tikai par birku, ko ziņotājs redz (kā read_club_tags politika v28b).
--   4. Galvenā grupa vienmēr ir publiska (CHECK clubs_main_public): viesis lasa galveno forumu caur skatiem.
--   5. vaibo_rotate_club_invite: jauns ielūguma kods pēc kolonnas noklusējuma (6 nejauši baiti hex). Izņemts biedrs
--      zina veco kodu, tāpēc administrators to nomaina.

-- ============================================================
-- 1. Biedra izņemšana
-- ============================================================
create or replace function vaibo_remove_club_member(p_user uuid, p_club uuid, p_target uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_main boolean;
  v_role text;
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  -- Slēdzene pirms pārbaudēm: izņemšana, iziešana un lomas maiņa vienai grupai iet pēc kārtas.
  select is_main into v_main from clubs where id = p_club for no key update;
  if not found then
    raise exception 'Grupa nav atrasta.' using errcode = 'P0001';
  end if;
  if not vaibo_is_global_admin(p_user)
     and not exists (select 1 from club_members where club_id = p_club and user_id = p_user and role = 'admin') then
    raise exception 'Biedrus var izņemt tikai grupas kapteinis.' using errcode = 'P0001';
  end if;
  if v_main then
    raise exception 'No galvenās grupas biedrus izņemt nevar.' using errcode = 'P0001';
  end if;
  if p_target = p_user then
    raise exception 'Sevi izņemt nevar. Izmanto "Iziet no grupas".' using errcode = 'P0001';
  end if;
  select role into v_role from club_members where club_id = p_club and user_id = p_target;
  if not found then
    raise exception 'Lietotājs nav grupas biedrs.' using errcode = 'P0001';
  end if;
  if v_role = 'admin' then
    raise exception 'Vispirms noņem kapteiņa lomu.' using errcode = 'P0001';
  end if;
  delete from club_members where club_id = p_club and user_id = p_target and role = 'member';
  if not found then
    raise exception 'Lietotājs nav grupas biedrs.' using errcode = 'P0001';
  end if;
end $$;

-- ============================================================
-- 2. Birkas pārdēvēšana
-- ============================================================
create unique index if not exists club_tags_club_name_key on club_tags (club_id, lower(name));

create or replace function vaibo_rename_club_tag(p_user uuid, p_tag uuid, p_name text) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_club uuid;
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  select club_id into v_club from club_tags where id = p_tag;
  if not found then
    raise exception 'Birka nav atrasta.' using errcode = 'P0001';
  end if;
  if not vaibo_is_global_admin(p_user)
     and not exists (select 1 from club_members where club_id = v_club and user_id = p_user and role = 'admin') then
    raise exception 'Birku var pārdēvēt tikai grupas kapteinis.' using errcode = 'P0001';
  end if;
  if not vaibo_text_ok(v_name, 1, 30) then
    raise exception 'Birkas nosaukumā var būt 1 līdz 30 zīmes.' using errcode = 'P0001';
  end if;
  perform 1 from clubs where id = v_club for no key update;
  if exists (select 1 from club_tags where club_id = v_club and lower(name) = lower(v_name) and id <> p_tag) then
    raise exception 'Grupai jau ir birka ar tādu nosaukumu.' using errcode = 'P0001';
  end if;
  update club_tags set name = v_name where id = p_tag and club_id = v_club;
  if not found then
    raise exception 'Birka nav atrasta.' using errcode = 'P0001';
  end if;
end $$;

-- v28b funkcija plus nosaukuma unikalitāte grupā (P0001 ar tekstu, nevis 23505 no indeksa).
create or replace function vaibo_create_club_tag(p_user uuid, p_club uuid, p_slug text, p_name text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_slug text := lower(btrim(coalesce(p_slug, '')));
  v_id   uuid;
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from clubs where id = p_club) then
    raise exception 'Grupa nav atrasta.' using errcode = 'P0001';
  end if;
  if not vaibo_is_global_admin(p_user)
     and not exists (select 1 from club_members where club_id = p_club and user_id = p_user and role = 'admin') then
    raise exception 'Birku var izveidot tikai grupas administrators.' using errcode = 'P0001';
  end if;
  if v_slug !~ '^[a-z0-9-]{2,30}$' then
    raise exception 'Birkas adresē var būt 2 līdz 30 mazie latīņu burti, cipari vai defises.' using errcode = 'P0001';
  end if;
  if not vaibo_text_ok(v_name, 1, 30) then
    raise exception 'Birkas nosaukumā var būt 1 līdz 30 zīmes.' using errcode = 'P0001';
  end if;
  if exists (select 1 from club_tags where slug = v_slug) then
    raise exception 'Tāda birka jau ir.' using errcode = 'P0001';
  end if;
  if exists (select 1 from club_tags where club_id = p_club and lower(name) = lower(v_name)) then
    raise exception 'Grupai jau ir birka ar tādu nosaukumu.' using errcode = 'P0001';
  end if;
  insert into club_tags (club_id, slug, name, created_by)
  values (p_club, v_slug, v_name, p_user)
  returning id into v_id;
  return v_id;
end $$;

-- ============================================================
-- 3. Ziņot par grupas birku
-- ============================================================
alter table reports drop constraint if exists reports_target_type_check;
alter table reports add constraint reports_target_type_check
  check (target_type in ('post', 'comment', 'profile', 'ship', 'message', 'assignment', 'submission', 'club_tag'));

-- v22b funkcija plus 'club_tag'. Redzamība kā read_club_tags: grupu drīkst lasīt (publiska, biedrs, globālais)
-- vai birka ir neizdzēstā publiskā tēmā. Kļūda ir viena, vai birka neeksistē vai nav redzama.
create or replace function guard_report_target() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.target_type = 'assignment' and not exists (
       select 1 from assignments s
       where s.id = new.target_id and s.deleted_at is null
         and (vaibo_is_global_admin(new.reporter_id)
              or exists (select 1 from club_members m where m.club_id = s.club_id and m.user_id = new.reporter_id))) then
    raise exception 'Uzdevums nav atrasts.' using errcode = 'P0001';
  end if;
  if new.target_type = 'submission' and not exists (
       select 1 from assignment_submissions sub join assignments s on s.id = sub.assignment_id
       where sub.id = new.target_id
         and (sub.user_id = new.reporter_id
              or vaibo_is_teacher(s.club_id, new.reporter_id)
              or vaibo_is_global_admin(new.reporter_id))) then
    raise exception 'Iesniegums nav atrasts.' using errcode = 'P0001';
  end if;
  if new.target_type = 'club_tag' and not exists (
       select 1 from club_tags t join clubs c on c.id = t.club_id
       where t.id = new.target_id
         and (c.visibility = 'public'
              or vaibo_is_global_admin(new.reporter_id)
              or exists (select 1 from club_members m where m.club_id = t.club_id and m.user_id = new.reporter_id)
              or vaibo_club_tag_has_public_post(t.id))) then
    raise exception 'Birka nav atrasta.' using errcode = 'P0001';
  end if;
  return new;
end $$;

-- ============================================================
-- 4. Galvenā grupa ir publiska
-- ============================================================
alter table clubs drop constraint if exists clubs_main_public;
alter table clubs add constraint clubs_main_public check (not is_main or visibility = 'public');

-- ============================================================
-- 5. Jauns ielūguma kods
-- ============================================================
-- Kods nāk no kolonnas noklusējuma (v2: encode(gen_random_bytes(6), 'hex')), tāpēc formāts ir viens.
-- 48 biti: sakritība ar citu grupu ir maz ticama, unikālā atslēga to tik un tā atsaka, tad mēģina vēlreiz.
create or replace function vaibo_rotate_club_invite(p_user uuid, p_club uuid) returns text
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  c_attempts constant integer := 3;
  v_main boolean;
  v_code text;
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  select is_main into v_main from clubs where id = p_club for no key update;
  if not found then
    raise exception 'Grupa nav atrasta.' using errcode = 'P0001';
  end if;
  if not vaibo_is_global_admin(p_user)
     and not exists (select 1 from club_members where club_id = p_club and user_id = p_user and role = 'admin') then
    raise exception 'Ielūguma kodu maina tikai grupas kapteinis.' using errcode = 'P0001';
  end if;
  if v_main then
    raise exception 'Galvenajai grupai ielūguma koda nav.' using errcode = 'P0001';
  end if;
  for i in 1..c_attempts loop
    begin
      update clubs set invite_code = default where id = p_club returning invite_code into v_code;
      return v_code;
    exception when unique_violation then
      if i = c_attempts then
        raise;
      end if;
    end;
  end loop;
  return v_code;
end $$;

revoke execute on function vaibo_remove_club_member(uuid, uuid, uuid), vaibo_rename_club_tag(uuid, uuid, text),
  vaibo_create_club_tag(uuid, uuid, text, text), vaibo_rotate_club_invite(uuid, uuid) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke execute on function vaibo_remove_club_member(uuid, uuid, uuid), vaibo_rename_club_tag(uuid, uuid, text),
      vaibo_create_club_tag(uuid, uuid, text, text), vaibo_rotate_club_invite(uuid, uuid) from anon, authenticated';
  end if;
end $$;

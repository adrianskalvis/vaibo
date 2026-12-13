-- v30b: kapteiņu aizsardzība (drošības audits pēc v30). Darbojas gan Supabase, gan tīrā PostgreSQL 16.
-- Pārlūka rpc: 20261213080300_v30b_captain_guard_rls.sql. Atkārtota palaišana ir droša.
--   1. AUGSTS: jebkurš kapteinis varēja noņemt lomu citam kapteinim (rpc_set_club_admin vai tiešs update role),
--      pēc tam izņemt to ar rpc_remove_club_member. Tagad citam kapteinim lomu noņem tikai grupas dibinātājs
--      (clubs.created_by, pašlaik kapteinis) vai globālais administrators. Sev lomu noņem katrs, ja paliek cits.
--      Noteikums ir gan vaibo_set_club_admin (rpc ceļš), gan guard_member_change (tiešs PostgREST update).
--   2. VIDĒJS: biedra izņemšana privātā grupā nomaina ielūguma kodu (izņemtais zina veco).
--   3. ZEMS: guard_report_rate un guard_member_change search_path ar pg_temp.

-- ============================================================
-- 1. Kurš drīkst noņemt kapteiņa lomu
-- ============================================================
create or replace function vaibo_can_demote_admin(p_actor uuid, p_club uuid, p_target uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select p_actor is not null and (
       p_actor = p_target
    or vaibo_is_global_admin(p_actor)
    or exists (select 1 from clubs c join club_members m on m.club_id = c.id and m.user_id = p_actor and m.role = 'admin'
               where c.id = p_club and c.created_by = p_actor))
$$;

-- v2 rpc_set_club_admin loģika ar lietotāju kā parametru plus dibinātāja noteikums. Vecie kļūdu teksti nav mainīti.
create or replace function vaibo_set_club_admin(p_user uuid, p_club uuid, p_target uuid, p_admin boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_main boolean;
  v_role text;
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  select is_main into v_main from clubs where id = p_club for update;
  if not found then
    raise exception 'Grupa nav atrasta.' using errcode = 'P0001';
  end if;
  if not vaibo_is_global_admin(p_user)
     and not exists (select 1 from club_members where club_id = p_club and user_id = p_user and role = 'admin') then
    raise exception 'Administratorus ieceļ tikai grupas administrators' using errcode = 'P0001';
  end if;
  select role into v_role from club_members where club_id = p_club and user_id = p_target;
  if not found then
    raise exception 'Lietotājs nav grupas biedrs' using errcode = 'P0001';
  end if;
  if not p_admin and v_role = 'admin' and not vaibo_can_demote_admin(p_user, p_club, p_target) then
    raise exception 'Citam kapteinim lomu noņem tikai grupas dibinātājs.' using errcode = 'P0001';
  end if;
  if not p_admin and not v_main
     and not exists (select 1 from club_members where club_id = p_club and role = 'admin' and user_id <> p_target) then
    raise exception 'Grupai jāpaliek vismaz vienam administratoram' using errcode = 'P0001';
  end if;
  update club_members set role = case when p_admin then 'admin' else 'member' end
   where club_id = p_club and user_id = p_target;
end $$;

-- v13 funkcija plus dibinātāja noteikums tiešam update un search_path ar pg_temp. Vecie kļūdu teksti nav mainīti.
create or replace function guard_member_change() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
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
  if tg_op = 'UPDATE' and old.role = 'admin' and new.role <> 'admin'
     and not vaibo_can_demote_admin(vaibo_jwt_sub(), old.club_id, old.user_id) then
    raise exception 'Citam kapteinim lomu noņem tikai grupas dibinātājs.' using errcode = 'P0001';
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

-- ============================================================
-- 2. Ielūguma kods pēc izņemšanas
-- ============================================================
-- Viens ģenerators: kolonnas noklusējums (v2: encode(gen_random_bytes(6), 'hex')), 3 mēģinājumi pret unikālo atslēgu.
create or replace function vaibo_new_club_invite(p_club uuid) returns text
language plpgsql security definer set search_path = public, extensions, pg_temp as $$
declare
  c_attempts constant integer := 3;
  v_code text;
begin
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

-- v30 funkcija, ģenerators iznests vaibo_new_club_invite.
create or replace function vaibo_rotate_club_invite(p_user uuid, p_club uuid) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_main boolean;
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
  return vaibo_new_club_invite(p_club);
end $$;

-- v30 funkcija plus jauns ielūguma kods privātā grupā.
create or replace function vaibo_remove_club_member(p_user uuid, p_club uuid, p_target uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_main       boolean;
  v_visibility text;
  v_role       text;
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  select is_main, visibility into v_main, v_visibility from clubs where id = p_club for no key update;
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
  if v_visibility = 'private' then
    perform vaibo_new_club_invite(p_club);
  end if;
end $$;

-- ============================================================
-- 3. Ziņojumu limits ar pg_temp search_path (v13 loģika nav mainīta)
-- ============================================================
create or replace function guard_report_rate() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_limit  constant integer  := 10;
  c_window constant interval := interval '1 hour';
begin
  if not vaibo_is_user_request() then
    return new;
  end if;
  new.created_at := now();
  perform 1 from profiles where id = new.reporter_id for no key update;
  if (select count(*) from reports
      where reporter_id = new.reporter_id and created_at > now() - c_window) >= c_limit then
    raise exception 'Pārāk daudz ziņojumu. Pamēģini pēc stundas.';
  end if;
  return new;
end $$;

revoke execute on function vaibo_can_demote_admin(uuid, uuid, uuid), vaibo_set_club_admin(uuid, uuid, uuid, boolean),
  vaibo_new_club_invite(uuid), vaibo_rotate_club_invite(uuid, uuid), vaibo_remove_club_member(uuid, uuid, uuid),
  guard_member_change(), guard_report_rate() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke execute on function vaibo_can_demote_admin(uuid, uuid, uuid), vaibo_set_club_admin(uuid, uuid, uuid, boolean),
      vaibo_new_club_invite(uuid), vaibo_rotate_club_invite(uuid, uuid), vaibo_remove_club_member(uuid, uuid, uuid),
      guard_member_change(), guard_report_rate() from anon, authenticated';
  end if;
end $$;

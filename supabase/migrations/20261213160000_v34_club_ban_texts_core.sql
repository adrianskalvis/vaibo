-- v34: aizlieguma teksti, klases skolotājs, tiesības pirms "Grupa nav atrasta.", aizliegums ne-biedram.
-- Darbojas gan Supabase, gan tīrā PostgreSQL 16. Pārlūka rpc: 20261213160100_v34_club_ban_texts_rls.sql. Atkārtota palaišana ir droša.
--   1. Saskarne saka "aizliegt ienākt" un "atļaut ienākt". v32 kļūdu teksti ar "bloķ" pārrakstīti tāpat.
--      moderate_report: mainīti tikai kļūdu teksti ('submission' zars, punkti beigās, "Nezināma darbība."),
--      pārējais ķermenis ir v32 burtiski.
--   2. vaibo_club_leader_word: klasē (clubs.kind = 'class', v22) "skolotājs", citur "grupas kapteinis".
--      Klases vārdu saņem tikai biedrs vai globālais. Svešais (arī aizliegtais) saņem grupas vārdu, lai teksts
--      neatklāj, ka uuid ir klase. Aizliegtā paša kļūdā lomas vārda nav: pieteicējs var nebūt bijis biedrs.
--   3. vaibo_remove_club_member, vaibo_club_unban, vaibo_club_bans, vaibo_club_invite: tiesību pārbaude notiek pirms
--      "Grupa nav atrasta.". Ne-kapteinis neesošai grupai saņem tiesību kļūdu. Globālais saņem "Grupa nav atrasta.".
--   4. vaibo_club_ban: aizliegums arī cilvēkam, kas nav biedrs. Biedru ar role member izņem kā vaibo_remove_club_member
--      ar p_ban. Dzēš mērķa pieteikumu šajā grupā.
--   5. Ātruma limits: 30 aizliegumi minūtē vienam lietotājam (abos ceļos), v27 žurnāls menu_action_log ar kind 'club_ban'.
--      Žurnāla rinda paliek pēc atļaušanas ienākt, tāpēc cikls "aizliedz, atļauj" limitu neapiet.

-- ============================================================
-- 1. Lomas vārds pēc grupas veida
-- ============================================================
-- p_form: 'only' (grupas kapteinis / skolotājs), 'gen' (kapteiņa / skolotāja).
create or replace function vaibo_club_leader_word(p_user uuid, p_club uuid, p_form text) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  with k as (
    select exists (
      select 1 from clubs c
      where c.id = p_club and c.kind = 'class'
        and (vaibo_is_global_admin(p_user)
          or exists (select 1 from club_members m where m.club_id = p_club and m.user_id = p_user))
    ) as is_class
  )
  select case p_form
    when 'only' then case when is_class then 'skolotājs' else 'grupas kapteinis' end
    when 'gen'  then case when is_class then 'skolotāja' else 'kapteiņa' end
  end
  from k
$$;

-- ============================================================
-- 2. Ātruma limits aizliegumiem (v27 žurnāls)
-- ============================================================
alter table menu_action_log drop constraint if exists menu_action_log_kind_check;
alter table menu_action_log add constraint menu_action_log_kind_check check (kind in ('save', 'pin', 'club_ban'));

-- Slēdz izsaucēja profilu (v27 vaibo_menu_rate_check to prasa), tad ieraksta un pārbauda limitu.
create or replace function vaibo_club_ban_rate_check(p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_max_bans_per_minute constant integer := 30;
begin
  perform 1 from profiles where id = p_user for no key update;
  perform vaibo_menu_rate_check(p_user, 'club_ban', c_max_bans_per_minute);
end $$;

-- ============================================================
-- 3. Aizliegtais netiek grupā (v32, jauni teksti)
-- ============================================================
create or replace function vaibo_assert_not_banned(p_club uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- Gaida vienlaicīgu izņemšanu ar aizliegumu (tā tur for no key update), pēc tam redz jauno club_bans rindu.
  perform 1 from clubs where id = p_club for share;
  if not exists (select 1 from club_bans where club_id = p_club and user_id = p_user) then
    return;
  end if;
  if vaibo_jwt_sub() is distinct from p_user then
    raise exception 'Šim lietotājam šajā grupā ir aizliegts ienākt. Vispirms atļauj ienākt.' using errcode = 'P0001';
  end if;
  raise exception 'Šajā grupā tev ir aizliegts ienākt.' using errcode = 'P0001';
end $$;

-- ============================================================
-- 4. Izņemšana, atļaušana ienākt, saraksts, ielūguma kods (v32, tiesības pirms esamības)
-- ============================================================
create or replace function vaibo_remove_club_member(p_user uuid, p_club uuid, p_target uuid, p_ban boolean) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_main       boolean;
  v_visibility text;
  v_founder    uuid;
  v_role       text;
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  if not vaibo_can_manage_members(p_user, p_club) then
    raise exception 'Biedrus var izņemt tikai %.', vaibo_club_leader_word(p_user, p_club, 'only') using errcode = 'P0001';
  end if;
  select is_main, visibility, created_by into v_main, v_visibility, v_founder
    from clubs where id = p_club for no key update;
  if not found then
    raise exception 'Grupa nav atrasta.' using errcode = 'P0001';
  end if;
  if v_main then
    raise exception 'No galvenās grupas biedrus izņemt nevar.' using errcode = 'P0001';
  end if;
  if p_target = p_user then
    raise exception 'Sevi izņemt nevar.' using errcode = 'P0001';
  end if;
  if coalesce(p_ban, false) and p_target = v_founder then
    raise exception 'Grupas dibinātājam aizliegt ienākt nevar.' using errcode = 'P0001';
  end if;
  if coalesce(p_ban, false) and vaibo_is_global_admin(p_target) then
    raise exception 'Globālajam administratoram aizliegt ienākt nevar.' using errcode = 'P0001';
  end if;
  select role into v_role from club_members where club_id = p_club and user_id = p_target;
  if not found then
    raise exception 'Lietotājs nav grupas biedrs.' using errcode = 'P0001';
  end if;
  if v_role = 'admin' then
    raise exception 'Vispirms noņem % lomu.', vaibo_club_leader_word(p_user, p_club, 'gen') using errcode = 'P0001';
  end if;
  if coalesce(p_ban, false) then
    perform vaibo_club_ban_rate_check(p_user);
  end if;
  delete from club_members where club_id = p_club and user_id = p_target and role = 'member';
  if not found then
    raise exception 'Lietotājs nav grupas biedrs.' using errcode = 'P0001';
  end if;
  if coalesce(p_ban, false) then
    insert into club_bans (club_id, user_id, banned_by) values (p_club, p_target, p_user)
    on conflict (club_id, user_id) do nothing;
    -- Vecs pieteikums pēc atļaušanas ienākt netraucē pieteikties no jauna (v2 rpc_join_club atver tikai 'approved').
    delete from club_join_requests where club_id = p_club and user_id = p_target;
  end if;
  if v_visibility = 'private' then
    perform vaibo_new_club_invite(p_club);
  end if;
end $$;

create or replace function vaibo_club_unban(p_user uuid, p_club uuid, p_target uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  if not vaibo_can_manage_members(p_user, p_club) then
    raise exception 'Atļaut ienākt var tikai %.', vaibo_club_leader_word(p_user, p_club, 'only') using errcode = 'P0001';
  end if;
  perform 1 from clubs where id = p_club for no key update;
  if not found then
    raise exception 'Grupa nav atrasta.' using errcode = 'P0001';
  end if;
  delete from club_bans where club_id = p_club and user_id = p_target;
  if not found then
    raise exception 'Šim lietotājam šajā grupā ienākt nav aizliegts.' using errcode = 'P0001';
  end if;
end $$;

create or replace function vaibo_club_bans(p_user uuid, p_club uuid)
returns table (user_id uuid, username text, created_at timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  if not vaibo_can_manage_members(p_user, p_club) then
    raise exception 'Aizliegumu sarakstu redz tikai %.', vaibo_club_leader_word(p_user, p_club, 'only') using errcode = 'P0001';
  end if;
  if not exists (select 1 from clubs where id = p_club) then
    raise exception 'Grupa nav atrasta.' using errcode = 'P0001';
  end if;
  return query
    select b.user_id, p.username, b.created_at
    from club_bans b join profiles p on p.id = b.user_id
    where b.club_id = p_club
    order by b.created_at desc;
end $$;

create or replace function vaibo_club_invite(p_user uuid, p_club uuid) returns text
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_code text;
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  if not vaibo_can_manage_members(p_user, p_club) then
    raise exception 'Ielūguma kodu redz tikai %.', vaibo_club_leader_word(p_user, p_club, 'only') using errcode = 'P0001';
  end if;
  select invite_code into v_code from clubs where id = p_club;
  if not found then
    raise exception 'Grupa nav atrasta.' using errcode = 'P0001';
  end if;
  return v_code;
end $$;

-- ============================================================
-- 5. Aizliegums cilvēkam, kas nav biedrs
-- ============================================================
create or replace function vaibo_club_ban(p_user uuid, p_club uuid, p_target uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_main    boolean;
  v_founder uuid;
  v_role    text;
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  if not vaibo_can_manage_members(p_user, p_club) then
    raise exception 'Aizliegt ienākt var tikai %.', vaibo_club_leader_word(p_user, p_club, 'only') using errcode = 'P0001';
  end if;
  -- Tā pati slēdzene kā v32 izņemšanai: vienlaicīga pievienošanās (vaibo_assert_not_banned, for share) gaida.
  select is_main, created_by into v_main, v_founder from clubs where id = p_club for no key update;
  if not found then
    raise exception 'Grupa nav atrasta.' using errcode = 'P0001';
  end if;
  if v_main then
    raise exception 'Galvenajā grupā aizliegt ienākt nevar.' using errcode = 'P0001';
  end if;
  if p_target is null or not exists (select 1 from profiles where id = p_target) then
    raise exception 'Lietotājs nav atrasts.' using errcode = 'P0001';
  end if;
  if p_target = p_user then
    raise exception 'Sev aizliegt ienākt nevar.' using errcode = 'P0001';
  end if;
  if p_target = v_founder then
    raise exception 'Grupas dibinātājam aizliegt ienākt nevar.' using errcode = 'P0001';
  end if;
  if vaibo_is_global_admin(p_target) then
    raise exception 'Globālajam administratoram aizliegt ienākt nevar.' using errcode = 'P0001';
  end if;
  select role into v_role from club_members where club_id = p_club and user_id = p_target;
  if v_role = 'admin' then
    raise exception 'Vispirms noņem % lomu.', vaibo_club_leader_word(p_user, p_club, 'gen') using errcode = 'P0001';
  end if;
  if v_role = 'member' then
    -- Biedrs: izņemšana ar aizliegumu (limits, pieteikums, jauns ielūguma kods privātā grupā).
    perform vaibo_remove_club_member(p_user, p_club, p_target, true);
    return;
  end if;
  perform vaibo_club_ban_rate_check(p_user);
  insert into club_bans (club_id, user_id, banned_by) values (p_club, p_target, p_user)
  on conflict (club_id, user_id) do nothing;
  delete from club_join_requests where club_id = p_club and user_id = p_target;
end $$;

-- ============================================================
-- 6. Ziņojumi: v32 funkcija, mainīti tikai kļūdu teksti
-- ============================================================
create or replace function moderate_report(p_report uuid, p_user uuid, p_action text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_min_tags constant integer := 1;
  r         reports;
  v_found   boolean := false;
  v_removed boolean := false;
  v_closed  integer := 0;
  v_club    uuid;
begin
  if not vaibo_is_global_admin(p_user) then
    raise exception 'Ziņojumus izskata tikai globālais administrators.' using errcode = 'P0001';
  end if;
  if p_action is null or p_action not in ('remove', 'dismiss') then
    raise exception 'Nezināma darbība.' using errcode = 'P0001';
  end if;
  select * into r from reports where id = p_report for update;
  if not found then
    raise exception 'Ziņojums nav atrasts.' using errcode = 'P0001';
  end if;

  if p_action = 'dismiss' then
    if r.status = 'resolved' then
      raise exception 'Ziņojums jau ir atrisināts, saturs noņemts.' using errcode = 'P0001';
    end if;
    if r.status = 'open' then
      update reports set status = 'dismissed', handled_by = p_user where id = r.id;
      v_closed := 1;
    end if;
    return jsonb_build_object('report_id', r.id, 'action', p_action, 'status', 'dismissed',
      'target_type', r.target_type, 'target_id', r.target_id,
      'target_found', null, 'target_removed', false, 'reports_closed', v_closed);
  end if;

  if r.target_type = 'ship' then
    raise exception 'Projektu šeit noņemt nevar. To dara projektu izskatīšanā.' using errcode = 'P0001';
  elsif r.target_type = 'profile' then
    raise exception 'Profilu šeit noņemt nevar. Kontu dzēš Supabase Auth panelī.' using errcode = 'P0001';
  elsif r.target_type = 'submission' then
    raise exception 'Iesniegumu šeit noņemt nevar. Noraidi ziņojumu vai aizliedz lietotājam ienākt.' using errcode = 'P0001';
  elsif r.target_type = 'message' then
    update messages set deleted_at = now() where id = r.target_id and deleted_at is null;
    v_removed := found;
    v_found := v_removed or exists (select 1 from messages where id = r.target_id);
  elsif r.target_type = 'post' then
    update posts set deleted_at = now(), deleted_by = p_user where id = r.target_id and deleted_at is null;
    v_removed := found;
    v_found := v_removed or exists (select 1 from posts where id = r.target_id);
  elsif r.target_type = 'comment' then
    update comments set deleted_at = now(), deleted_by = p_user where id = r.target_id and deleted_at is null;
    v_removed := found;
    v_found := v_removed or exists (select 1 from comments where id = r.target_id);
  elsif r.target_type = 'assignment' then
    update assignments set deleted_at = now(), updated_at = now() where id = r.target_id and deleted_at is null;
    v_removed := found;
    v_found := v_removed or exists (select 1 from assignments where id = r.target_id);
  elsif r.target_type = 'club_tag' then
    select club_id into v_club from club_tags where id = r.target_id;
    if found then
      -- Slēdzene kā v29 vaibo_delete_club_tag: divas vienlaicīgas dzēšanas neizdzēš pēdējās birkas.
      perform 1 from clubs where id = v_club for no key update;
      if (select count(*) from club_tags where club_id = v_club) <= c_min_tags then
        raise exception 'Šī ir grupas vienīgā birka, to dzēst nevar. Pārdēvē to vai noraidi ziņojumu.' using errcode = 'P0001';
      end if;
      delete from club_tags where id = r.target_id and club_id = v_club;
      v_removed := found;
    end if;
    v_found := v_removed or exists (select 1 from club_tags where id = r.target_id);
  elsif r.target_type = 'compilo_snippet' then
    delete from compilo_snippets where id = r.target_id;
    v_removed := found;
    v_found := v_removed;
  end if;

  update reports set status = 'resolved', handled_by = p_user
   where target_type = r.target_type and target_id = r.target_id
     and (status = 'open' or id = r.id) and status <> 'resolved';
  get diagnostics v_closed = row_count;

  return jsonb_build_object('report_id', r.id, 'action', p_action, 'status', 'resolved',
    'target_type', r.target_type, 'target_id', r.target_id,
    'target_found', v_found, 'target_removed', v_removed, 'reports_closed', v_closed);
end $$;

-- ============================================================
-- 7. Tiesības (arī bez rls faila)
-- ============================================================
revoke execute on function vaibo_club_leader_word(uuid, uuid, text), vaibo_club_ban_rate_check(uuid),
  vaibo_assert_not_banned(uuid, uuid), vaibo_remove_club_member(uuid, uuid, uuid, boolean),
  vaibo_club_unban(uuid, uuid, uuid), vaibo_club_bans(uuid, uuid), vaibo_club_invite(uuid, uuid),
  vaibo_club_ban(uuid, uuid, uuid), moderate_report(uuid, uuid, text) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke execute on function vaibo_club_leader_word(uuid, uuid, text), vaibo_club_ban_rate_check(uuid),
      vaibo_assert_not_banned(uuid, uuid), vaibo_remove_club_member(uuid, uuid, uuid, boolean),
      vaibo_club_unban(uuid, uuid, uuid), vaibo_club_bans(uuid, uuid), vaibo_club_invite(uuid, uuid),
      vaibo_club_ban(uuid, uuid, uuid), moderate_report(uuid, uuid, text) from anon, authenticated';
  end if;
end $$;

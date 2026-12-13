-- v32: grupas bloķēšana, ielūguma koda tiesības, ziņojumu "Noņemt" birkām un Compilo fragmentiem.
-- Darbojas gan Supabase, gan tīrā PostgreSQL 16. Pārlūka rpc: 20261213100100_v32_club_bans_rls.sql. Atkārtota palaišana ir droša.
--   1. club_bans (grupa + lietotājs). Raksta tikai vaibo_remove_club_member ar p_ban un vaibo_club_unban.
--      Bloķētu lietotāju grupā neielaiž neviens ceļš: trigeris uz club_members insert (publiska pievienošanās, tiešs
--      PostgREST insert, ielūguma kods, pieteikuma apstiprināšana) un uz club_join_requests ar statusu 'pending'.
--      Trigeris slēdz grupas rindu ar for share: tas gaida vienlaicīgu izņemšanu ar bloķēšanu (for no key update).
--   2. Bloķē un atbloķē tie paši, kas izņem biedrus: grupas kapteinis (klasē skolotājs, role = 'admin') vai globālais.
--      Grupas dibinātāju (clubs.created_by) un globālo administratoru bloķēt nevar.
--   3. vaibo_club_invite: ielūguma kodu redz tikai grupas kapteinis vai globālais (līdz šim jebkurš biedrs, v2).
--   4. moderate_report "remove": club_tag dzēš birku (pēdējo birku nedzēš, v29 noteikums), compilo_snippet dzēš fragmentu.
--      Fragmentu dzēš, jo kopīgošanas atslēgšanu īpašnieks atceltu ar vienu update (is_shared ir viņa kolonna, v31).
--   5. v31 limita teksts: "koda gabaliem".

-- ============================================================
-- 1. Tabula
-- ============================================================
create table if not exists club_bans (
  club_id    uuid not null references clubs(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  banned_by  uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (club_id, user_id)
);

create index if not exists club_bans_user_idx on club_bans (user_id);

alter table club_bans enable row level security;
revoke all on club_bans from public;

-- Kurš drīkst izņemt, bloķēt un atbloķēt (tas pats nosacījums kā v30 vaibo_remove_club_member).
create or replace function vaibo_can_manage_members(p_user uuid, p_club uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select p_user is not null and (
       vaibo_is_global_admin(p_user)
    or exists (select 1 from club_members where club_id = p_club and user_id = p_user and role = 'admin'))
$$;

-- ============================================================
-- 2. Bloķētais netiek grupā
-- ============================================================
create or replace function vaibo_assert_not_banned(p_club uuid, p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  -- Gaida vienlaicīgu izņemšanu ar bloķēšanu (tā tur for no key update), pēc tam redz jauno club_bans rindu.
  perform 1 from clubs where id = p_club for share;
  if not exists (select 1 from club_bans where club_id = p_club and user_id = p_user) then
    return;
  end if;
  if vaibo_jwt_sub() is distinct from p_user then
    raise exception 'Lietotājs šajā grupā ir bloķēts. Vispirms atbloķē.' using errcode = 'P0001';
  end if;
  raise exception 'Tevi no šīs grupas ir izņēmis kapteinis.' using errcode = 'P0001';
end $$;

create or replace function guard_club_ban_member() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform vaibo_assert_not_banned(new.club_id, new.user_id);
  return new;
end $$;

drop trigger if exists club_members_ban_guard on club_members;
create trigger club_members_ban_guard before insert or update of club_id, user_id on club_members
  for each row execute function guard_club_ban_member();

create or replace function guard_club_ban_request() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.status = 'pending' then
    perform vaibo_assert_not_banned(new.club_id, new.user_id);
  end if;
  return new;
end $$;

drop trigger if exists club_join_requests_ban_guard on club_join_requests;
create trigger club_join_requests_ban_guard before insert or update on club_join_requests
  for each row execute function guard_club_ban_request();

-- ============================================================
-- 3. Izņemšana ar bloķēšanu, atbloķēšana, saraksts
-- ============================================================
-- v30b funkcija plus p_ban. Vecais 3 parametru paraksts paliek (v30 rpc un testi), tas sauc šo ar p_ban = false.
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
  select is_main, visibility, created_by into v_main, v_visibility, v_founder
    from clubs where id = p_club for no key update;
  if not found then
    raise exception 'Grupa nav atrasta.' using errcode = 'P0001';
  end if;
  if not vaibo_can_manage_members(p_user, p_club) then
    raise exception 'Biedrus var izņemt tikai grupas kapteinis.' using errcode = 'P0001';
  end if;
  if v_main then
    raise exception 'No galvenās grupas biedrus izņemt nevar.' using errcode = 'P0001';
  end if;
  if p_target = p_user then
    raise exception 'Sevi izņemt nevar. Izmanto "Iziet no grupas".' using errcode = 'P0001';
  end if;
  if coalesce(p_ban, false) and p_target = v_founder then
    raise exception 'Grupas dibinātāju bloķēt nevar.' using errcode = 'P0001';
  end if;
  if coalesce(p_ban, false) and vaibo_is_global_admin(p_target) then
    raise exception 'Globālo administratoru bloķēt nevar.' using errcode = 'P0001';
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
  if coalesce(p_ban, false) then
    insert into club_bans (club_id, user_id, banned_by) values (p_club, p_target, p_user)
    on conflict (club_id, user_id) do nothing;
    -- Vecs pieteikums pēc atbloķēšanas netraucē pieteikties no jauna (v2 rpc_join_club atver tikai 'approved').
    delete from club_join_requests where club_id = p_club and user_id = p_target;
  end if;
  if v_visibility = 'private' then
    perform vaibo_new_club_invite(p_club);
  end if;
end $$;

create or replace function vaibo_remove_club_member(p_user uuid, p_club uuid, p_target uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  select vaibo_remove_club_member(p_user, p_club, p_target, false)
$$;

create or replace function vaibo_club_unban(p_user uuid, p_club uuid, p_target uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  perform 1 from clubs where id = p_club for no key update;
  if not found then
    raise exception 'Grupa nav atrasta.' using errcode = 'P0001';
  end if;
  if not vaibo_can_manage_members(p_user, p_club) then
    raise exception 'Atbloķēt var tikai grupas kapteinis.' using errcode = 'P0001';
  end if;
  delete from club_bans where club_id = p_club and user_id = p_target;
  if not found then
    raise exception 'Lietotājs šajā grupā nav bloķēts.' using errcode = 'P0001';
  end if;
end $$;

create or replace function vaibo_club_bans(p_user uuid, p_club uuid)
returns table (user_id uuid, username text, created_at timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from clubs where id = p_club) then
    raise exception 'Grupa nav atrasta.' using errcode = 'P0001';
  end if;
  if not vaibo_can_manage_members(p_user, p_club) then
    raise exception 'Bloķētos redz tikai grupas kapteinis.' using errcode = 'P0001';
  end if;
  return query
    select b.user_id, p.username, b.created_at
    from club_bans b join profiles p on p.id = b.user_id
    where b.club_id = p_club
    order by b.created_at desc;
end $$;

-- ============================================================
-- 4. Ielūguma kods tikai kapteinim
-- ============================================================
create or replace function vaibo_club_invite(p_user uuid, p_club uuid) returns text
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_code text;
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  select invite_code into v_code from clubs where id = p_club;
  if not found then
    raise exception 'Grupa nav atrasta.' using errcode = 'P0001';
  end if;
  if not vaibo_can_manage_members(p_user, p_club) then
    raise exception 'Ielūguma kodu redz tikai grupas kapteinis.' using errcode = 'P0001';
  end if;
  return v_code;
end $$;

-- ============================================================
-- 5. Ziņojumi: "Noņemt" birkai un Compilo fragmentam
-- ============================================================
-- v22b funkcija plus 'club_tag' un 'compilo_snippet'. Pārējie zari nav mainīti.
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
    raise exception 'Ziņojumus izskata tikai globālais administrators' using errcode = 'P0001';
  end if;
  if p_action is null or p_action not in ('remove', 'dismiss') then
    raise exception 'Darbība ir remove vai dismiss' using errcode = 'P0001';
  end if;
  select * into r from reports where id = p_report for update;
  if not found then
    raise exception 'Ziņojums nav atrasts' using errcode = 'P0001';
  end if;

  if p_action = 'dismiss' then
    if r.status = 'resolved' then
      raise exception 'Ziņojums jau ir atrisināts, saturs noņemts' using errcode = 'P0001';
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
    raise exception 'Iesniegumu šeit noņemt nevar. Noraidi ziņojumu vai bloķē lietotāju.' using errcode = 'P0001';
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
-- 6. Compilo limita teksts
-- ============================================================
-- v31 funkcija, mainīts tikai kļūdas teksts.
create or replace function guard_compilo_snippet_insert() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_max_per_user constant integer := 200;
  v_count integer;
begin
  perform 1 from profiles where id = new.user_id for no key update;
  select count(*) into v_count from compilo_snippets where user_id = new.user_id;
  if v_count >= c_max_per_user then
    raise exception 'Saglabāt var līdz 200 koda gabaliem. Vispirms izdzēs kādu.' using errcode = 'P0001';
  end if;
  new.created_at := now();
  new.updated_at := now();
  return new;
end $$;

-- ============================================================
-- 7. Tiesības (arī bez rls faila)
-- ============================================================
revoke execute on function vaibo_can_manage_members(uuid, uuid), vaibo_assert_not_banned(uuid, uuid),
  guard_club_ban_member(), guard_club_ban_request(), vaibo_remove_club_member(uuid, uuid, uuid, boolean),
  vaibo_remove_club_member(uuid, uuid, uuid), vaibo_club_unban(uuid, uuid, uuid), vaibo_club_bans(uuid, uuid),
  vaibo_club_invite(uuid, uuid), moderate_report(uuid, uuid, text), guard_compilo_snippet_insert() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on club_bans from anon, authenticated';
    execute 'revoke execute on function vaibo_can_manage_members(uuid, uuid), vaibo_assert_not_banned(uuid, uuid),
      guard_club_ban_member(), guard_club_ban_request(), vaibo_remove_club_member(uuid, uuid, uuid, boolean),
      vaibo_remove_club_member(uuid, uuid, uuid), vaibo_club_unban(uuid, uuid, uuid), vaibo_club_bans(uuid, uuid),
      vaibo_club_invite(uuid, uuid), moderate_report(uuid, uuid, text), guard_compilo_snippet_insert() from anon, authenticated';
  end if;
end $$;

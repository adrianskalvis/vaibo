-- v39b (punkts 32, audits): compilo_sql_status neparāda vecos vaicājumus citas klases skolotājam.
-- Darbojas gan Supabase, gan tīrā PostgreSQL 16. Palaid pēc 20261213220000_v39_compilo_sql_status_core.sql.
-- Atkārtota palaišana ir droša.
--   1. Izstāšanās: pēc club_members dzēšanas, ja lietotājs vairs nav skolēns (role <> 'admin') nevienā klasē
--      (clubs.kind = 'class'), viņa compilo_sql_status rinda tiek dzēsta. Tāpat pēc role maiņas uz 'admin'.
--   2. Pievienošanās klasei kā skolēnam (role <> 'admin') dzēš rindu. Jaunās klases skolotājs neredz vaicājumus
--      no citas klases. Pārlūks statusu atsūta no jauna pēc nākamās palaišanas.
--   3. vaibo_save_compilo_sql_status: ja rinda atjaunota pēdējās 2 sekundēs, saglabājums neko nemaina un
--      atgriežas bez kļūdas. Forma tiek pārbaudīta pirms tam, tāpēc nederīgi dati vienmēr dod P0001.

-- ============================================================
-- 1. Rindas tīrīšana pēc dalības maiņas
-- ============================================================
create or replace function vaibo_is_class_student(p_user uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from club_members m join clubs c on c.id = m.club_id
                 where m.user_id = p_user and m.role <> 'admin' and c.kind = 'class')
$$;

create or replace function vaibo_compilo_sql_status_on_member_change() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if tg_op = 'INSERT' then
    if new.role <> 'admin' and exists (select 1 from clubs where id = new.club_id and kind = 'class') then
      delete from compilo_sql_status where user_id = new.user_id;
    end if;
    return null;
  end if;

  if tg_op = 'UPDATE' and not (new.role = 'admin' and old.role <> 'admin') then
    return null;
  end if;
  if not vaibo_is_class_student(old.user_id) then
    delete from compilo_sql_status where user_id = old.user_id;
  end if;
  return null;
end $$;

drop trigger if exists club_members_compilo_sql_status on club_members;
create trigger club_members_compilo_sql_status after insert or update of role or delete on club_members
  for each row execute function vaibo_compilo_sql_status_on_member_change();

-- ============================================================
-- 2. Saglabāšana ar 2 sekunžu ierobežojumu
-- ============================================================
create or replace function vaibo_save_compilo_sql_status(p_user uuid, p_tables jsonb, p_queries jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_min_interval constant interval := interval '2 seconds';
  v_updated_at timestamptz;
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  if not vaibo_compilo_sql_status_ok(p_tables, p_queries)
     or pg_column_size(p_tables) + pg_column_size(p_queries) > 65536 then
    raise exception 'SQL datubāzes aprakstu nevar saglabāt: līdz 50 tabulām, 100 kolonnām tabulā un 10 vaicājumiem līdz 2000 zīmēm.'
      using errcode = 'P0001';
  end if;
  select updated_at into v_updated_at from compilo_sql_status where user_id = p_user for update;
  if found and v_updated_at > now() - c_min_interval then
    return;
  end if;
  insert into compilo_sql_status (user_id, tables, queries, updated_at)
  values (p_user, p_tables, p_queries, now())
  on conflict (user_id) do update
    set tables = excluded.tables, queries = excluded.queries, updated_at = now();
end $$;

revoke execute on function vaibo_is_class_student(uuid), vaibo_compilo_sql_status_on_member_change(),
  vaibo_save_compilo_sql_status(uuid, jsonb, jsonb) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke execute on function vaibo_is_class_student(uuid), vaibo_compilo_sql_status_on_member_change(),
      vaibo_save_compilo_sql_status(uuid, jsonb, jsonb) from anon, authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant execute on function vaibo_save_compilo_sql_status(uuid, jsonb, jsonb) to service_role';
  end if;
end $$;

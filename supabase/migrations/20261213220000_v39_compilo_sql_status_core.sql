-- v39 (punkts 32): Compilo SQL statuss klases skolotājam. Darbojas gan Supabase, gan tīrā PostgreSQL 16.
-- Politikas, tiesības un rpc_*: 20261213220100_v39_compilo_sql_status_rls.sql. Atkārtota palaišana ir droša.
--   1. compilo_sql_status: viena rinda lietotājam. tables ir PGlite datubāzes shēma (tabulas un kolonnas),
--      queries ir pēdējie vaicājumi, jaunākais pirmais. Pašu datubāzi glabā Storage (v38), šeit tikai apraksts.
--   2. Forma: tables līdz 50 tabulām, katrā līdz 100 kolonnām; queries līdz 10, katrs 1..2000 zīmes;
--      kopā līdz 64 KB. CHECK lieto vaibo_compilo_sql_status_ok, tāpēc nederīgu rindu nevar ierakstīt arī tieši.
--   3. Raksta tikai vaibo_save_compilo_sql_status un vaibo_clear_compilo_sql_status (pārlūkam rpc_* rls failā).
--   4. vaibo_class_sql_status: klases skolotājs vai globālais administrators redz visus skolēnus
--      (club_members.role <> 'admin') ar viņu statusu. Skolēns bez statusa ir sarakstā ar null.
--      Tikai klasē (clubs.kind = 'class'). Parastā grupā 42501 arī globālajam administratoram.
--   5. profiles kolonnas display_name nav. Kolonna display_name atgriež null, lai lietotnes tips (lib/data/compilo.ts)
--      paliek tas pats, kad profilam vārds parādīsies.
-- Lietotājs funkcijās nāk kā parametrs p_user, jo lokālajā testu datubāzē auth.uid() nav (kā v22).

-- ============================================================
-- 1. Formas pārbaude
-- ============================================================
create or replace function vaibo_compilo_sql_status_ok(p_tables jsonb, p_queries jsonb) returns boolean
language plpgsql immutable set search_path = public, pg_temp as $$
declare
  c_max_tables  constant integer := 50;
  c_max_columns constant integer := 100;
  c_max_queries constant integer := 10;
  c_max_query   constant integer := 2000;
  c_max_name    constant integer := 63;
  v_table  jsonb;
  v_column jsonb;
  v_query  jsonb;
begin
  if p_tables is null or p_queries is null
     or jsonb_typeof(p_tables) <> 'array' or jsonb_typeof(p_queries) <> 'array'
     or jsonb_array_length(p_tables) > c_max_tables or jsonb_array_length(p_queries) > c_max_queries then
    return false;
  end if;

  for v_table in select value from jsonb_array_elements(p_tables) loop
    if jsonb_typeof(v_table) <> 'object'
       or jsonb_typeof(v_table -> 'name') is distinct from 'string'
       or char_length(v_table ->> 'name') not between 1 and c_max_name
       or jsonb_typeof(v_table -> 'columns') is distinct from 'array'
       or jsonb_array_length(v_table -> 'columns') > c_max_columns then
      return false;
    end if;
    for v_column in select value from jsonb_array_elements(v_table -> 'columns') loop
      if jsonb_typeof(v_column) <> 'object'
         or jsonb_typeof(v_column -> 'name') is distinct from 'string'
         or char_length(v_column ->> 'name') not between 1 and c_max_name
         or jsonb_typeof(v_column -> 'type') is distinct from 'string'
         or char_length(v_column ->> 'type') not between 1 and c_max_name
         or jsonb_typeof(v_column -> 'pk') is distinct from 'boolean'
         or coalesce(jsonb_typeof(v_column -> 'fk'), 'null') not in ('null', 'string')
         or (jsonb_typeof(v_column -> 'fk') = 'string' and char_length(v_column ->> 'fk') not between 1 and c_max_name) then
        return false;
      end if;
    end loop;
  end loop;

  for v_query in select value from jsonb_array_elements(p_queries) loop
    if jsonb_typeof(v_query) <> 'string' or char_length(v_query #>> '{}') not between 1 and c_max_query then
      return false;
    end if;
  end loop;
  return true;
end $$;

-- ============================================================
-- 2. Tabula
-- ============================================================
create table if not exists compilo_sql_status (
  user_id    uuid primary key references profiles(id) on delete cascade,
  tables     jsonb not null default '[]',
  queries    jsonb not null default '[]',
  updated_at timestamptz not null default now(),
  is_demo    boolean not null default false,
  constraint compilo_sql_status_shape_check check (vaibo_compilo_sql_status_ok(tables, queries)),
  -- 64 KB rindā: klases saraksts ar 30 skolēniem ir līdz 2 MB.
  constraint compilo_sql_status_size_check check (pg_column_size(tables) + pg_column_size(queries) <= 65536)
);
alter table compilo_sql_status enable row level security;

-- ============================================================
-- 3. Rakstīšana
-- ============================================================
create or replace function vaibo_save_compilo_sql_status(p_user uuid, p_tables jsonb, p_queries jsonb) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  if not vaibo_compilo_sql_status_ok(p_tables, p_queries)
     or pg_column_size(p_tables) + pg_column_size(p_queries) > 65536 then
    raise exception 'SQL datubāzes aprakstu nevar saglabāt: līdz 50 tabulām, 100 kolonnām tabulā un 10 vaicājumiem līdz 2000 zīmēm.'
      using errcode = 'P0001';
  end if;
  insert into compilo_sql_status (user_id, tables, queries, updated_at)
  values (p_user, p_tables, p_queries, now())
  on conflict (user_id) do update
    set tables = excluded.tables, queries = excluded.queries, updated_at = now();
end $$;

create or replace function vaibo_clear_compilo_sql_status(p_user uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  delete from compilo_sql_status where user_id = p_user;
end $$;

-- ============================================================
-- 4. Skolotāja skats
-- ============================================================
create or replace function vaibo_class_sql_status(p_club uuid, p_user uuid)
returns table (user_id uuid, username text, display_name text, avatar_url text,
               tables jsonb, queries jsonb, updated_at timestamptz)
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from clubs c where c.id = p_club and c.kind = 'class')
     or not (vaibo_is_teacher(p_club, p_user) or vaibo_is_global_admin(p_user)) then
    raise exception 'Skolēnu SQL darbus redz tikai klases skolotāji.' using errcode = '42501';
  end if;
  return query
    select m.user_id, p.username, null::text, p.avatar_url, s.tables, s.queries, s.updated_at
    from club_members m
    join profiles p on p.id = m.user_id
    left join compilo_sql_status s on s.user_id = m.user_id
    where m.club_id = p_club and m.role <> 'admin'
    order by p.username;
end $$;

revoke execute on function vaibo_compilo_sql_status_ok(jsonb, jsonb),
  vaibo_save_compilo_sql_status(uuid, jsonb, jsonb), vaibo_clear_compilo_sql_status(uuid),
  vaibo_class_sql_status(uuid, uuid) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on compilo_sql_status from anon, authenticated';
    execute 'revoke execute on function vaibo_compilo_sql_status_ok(jsonb, jsonb),
      vaibo_save_compilo_sql_status(uuid, jsonb, jsonb), vaibo_clear_compilo_sql_status(uuid),
      vaibo_class_sql_status(uuid, uuid) from anon, authenticated';
  end if;
end $$;

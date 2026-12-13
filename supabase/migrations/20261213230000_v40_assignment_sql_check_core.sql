-- v40 (punkts 32): klases SQL uzdevums ar automātisku pārbaudi. Darbojas gan Supabase, gan tīrā PostgreSQL 16.
-- Politikas, tiesības un rpc_*: 20261213230100_v40_assignment_sql_check_rls.sql. Atkārtota palaišana ir droša.
--   1. assignment_sql_checks: viena rinda uzdevumam. setup_sql skolēns palaiž savā PGlite datubāzē,
--      expected ir gaidītais vaicājuma rezultāts. expected redz tikai skolotājs.
--   2. Forma (vaibo_sql_result_ok): {"columns": 1..100 virknes, "rows": līdz 500 rindām, katra tik gara kā columns,
--      šūna virkne līdz 1001 zīmei}. Citas atslēgas nav atļautas. Rinda kopā līdz 256 KB.
--   3. Pārbaude ir tikai klases uzdevumam (clubs.kind = 'class'): trigeris atsaka arī tiešu ierakstu (23514).
--   4. vaibo_check_sql_assignment: skolēns atsūta vaicājumu un PGlite rezultātu. Kolonnas salīdzina precīzi un secībā.
--      ordered: rindas precīzi secībā, citādi kā multikopu (kārto pēc r::text). Izdevies: assignment_submit ar vaicājumu.
--      Limits: 60 pārbaudes 10 minūtēs (assignment_sql_check_log, profila rinda FOR NO KEY UPDATE kā assignment_submit).
-- Lietotājs funkcijās nāk kā parametrs p_user, jo lokālajā testu datubāzē auth.uid() nav (kā v22).

-- ============================================================
-- 1. Formas pārbaude
-- ============================================================
create or replace function vaibo_sql_result_ok(p jsonb) returns boolean
language plpgsql immutable set search_path = public, pg_temp as $$
declare
  c_max_columns constant integer := 100;
  c_max_rows    constant integer := 500;
  c_max_cell    constant integer := 1001;
  v_width integer;
  v_row   jsonb;
  v_cell  jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object'
     or (p - 'columns' - 'rows') <> '{}'::jsonb
     or jsonb_typeof(p -> 'columns') is distinct from 'array'
     or jsonb_typeof(p -> 'rows') is distinct from 'array' then
    return false;
  end if;
  v_width := jsonb_array_length(p -> 'columns');
  if v_width not between 1 and c_max_columns or jsonb_array_length(p -> 'rows') > c_max_rows then
    return false;
  end if;

  for v_cell in select value from jsonb_array_elements(p -> 'columns') loop
    if jsonb_typeof(v_cell) <> 'string' or char_length(v_cell #>> '{}') > c_max_cell then
      return false;
    end if;
  end loop;

  for v_row in select value from jsonb_array_elements(p -> 'rows') loop
    if jsonb_typeof(v_row) <> 'array' or jsonb_array_length(v_row) <> v_width then
      return false;
    end if;
    for v_cell in select value from jsonb_array_elements(v_row) loop
      if jsonb_typeof(v_cell) <> 'string' or char_length(v_cell #>> '{}') > c_max_cell then
        return false;
      end if;
    end loop;
  end loop;
  return true;
end $$;

-- ============================================================
-- 2. Tabulas
-- ============================================================
create table if not exists assignment_sql_checks (
  assignment_id uuid primary key references assignments(id) on delete cascade,
  setup_sql     text not null,
  expected      jsonb not null,
  ordered       boolean not null default false,
  updated_at    timestamptz not null default now(),
  is_demo       boolean not null default false,
  constraint assignment_sql_checks_setup_check check (vaibo_text_ok(setup_sql, 0, 20000, true)),
  constraint assignment_sql_checks_expected_check check (vaibo_sql_result_ok(expected)),
  constraint assignment_sql_checks_size_check check (pg_column_size(setup_sql) + pg_column_size(expected) <= 262144)
);
alter table assignment_sql_checks enable row level security;

create table if not exists assignment_sql_check_log (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references profiles(id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index if not exists assignment_sql_check_log_user_created on assignment_sql_check_log (user_id, created_at);
alter table assignment_sql_check_log enable row level security;

-- Tikai klases uzdevumam. clubs.kind pēc izveides nemainās (v22), tāpēc pietiek pārbaudīt ierakstot.
create or replace function vaibo_assignment_sql_checks_class_only() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not exists (select 1 from assignments a join clubs c on c.id = a.club_id
                 where a.id = new.assignment_id and c.kind = 'class') then
    raise exception 'SQL pārbaude ir tikai klases uzdevumam.' using errcode = '23514';
  end if;
  return new;
end $$;

drop trigger if exists assignment_sql_checks_class_only on assignment_sql_checks;
create trigger assignment_sql_checks_class_only before insert or update of assignment_id on assignment_sql_checks
  for each row execute function vaibo_assignment_sql_checks_class_only();

-- ============================================================
-- 3. Skolotājs
-- ============================================================
create or replace function vaibo_set_sql_check(p_user uuid, p_assignment uuid, p_setup text, p_expected jsonb, p_ordered boolean)
returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform vaibo_assignment_for_teacher(p_assignment, p_user, 'SQL pārbaudi var iestatīt tikai skolotājs.');
  if not vaibo_text_ok(p_setup, 0, 20000, true) then
    raise exception 'Sākuma SQL var būt līdz 20000 zīmēm.' using errcode = 'P0001';
  end if;
  if not vaibo_sql_result_ok(p_expected) or pg_column_size(p_setup) + pg_column_size(p_expected) > 262144 then
    raise exception 'Gaidītais rezultāts: 1 līdz 100 kolonnas, līdz 500 rindām, šūnā līdz 1001 zīmei, kopā līdz 256 KB.'
      using errcode = 'P0001';
  end if;
  insert into assignment_sql_checks (assignment_id, setup_sql, expected, ordered, updated_at)
  values (p_assignment, p_setup, p_expected, coalesce(p_ordered, false), now())
  on conflict (assignment_id) do update
    set setup_sql = excluded.setup_sql, expected = excluded.expected, ordered = excluded.ordered, updated_at = now();
end $$;

create or replace function vaibo_clear_sql_check(p_user uuid, p_assignment uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform vaibo_assignment_for_teacher(p_assignment, p_user, 'SQL pārbaudi var noņemt tikai skolotājs.');
  delete from assignment_sql_checks where assignment_id = p_assignment;
end $$;

create or replace function vaibo_sql_check_expected(p_user uuid, p_assignment uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  perform vaibo_assignment_for_teacher(p_assignment, p_user, 'Gaidīto rezultātu redz tikai skolotājs.');
  return (select expected from assignment_sql_checks where assignment_id = p_assignment);
end $$;

-- ============================================================
-- 4. Klases biedrs
-- ============================================================
-- Klases biedrs vai globālais administrators. expected neatgriež nekad.
create or replace function vaibo_sql_check_setup(p_user uuid, p_assignment uuid)
returns table (setup_sql text, ordered boolean)
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_club uuid;
begin
  select a.club_id into v_club from assignments a where a.id = p_assignment and a.deleted_at is null;
  if v_club is null or p_user is null
     or not (exists (select 1 from club_members m where m.club_id = v_club and m.user_id = p_user)
             or vaibo_is_global_admin(p_user)) then
    raise exception 'Uzdevums nav atrasts.' using errcode = 'P0001';
  end if;
  return query select k.setup_sql, k.ordered from assignment_sql_checks k where k.assignment_id = p_assignment;
end $$;

-- Rindas multikopa: kārtošana pēc r::text dod vienu secību neatkarīgi no ievades secības.
create or replace function vaibo_sql_rows_sorted(p_rows jsonb) returns jsonb
language sql immutable set search_path = public, pg_temp as $$
  select coalesce(jsonb_agg(r order by r::text), '[]'::jsonb) from jsonb_array_elements(p_rows) r
$$;

create or replace function vaibo_check_sql_assignment(p_user uuid, p_assignment uuid, p_query text, p_result jsonb)
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_limit  constant integer  := 60;
  c_window constant interval := interval '10 minutes';
  s        assignments;
  k        assignment_sql_checks;
  v_reason text;
  v_status text;
begin
  select * into s from assignments where id = p_assignment and deleted_at is null for share;
  if not found or p_user is null
     or not exists (select 1 from club_members where club_id = s.club_id and user_id = p_user) then
    raise exception 'Uzdevums nav atrasts.' using errcode = 'P0001';
  end if;
  if vaibo_is_teacher(s.club_id, p_user) then
    raise exception 'Skolotājs SQL pārbaudi nepilda.' using errcode = '42501';
  end if;
  select * into k from assignment_sql_checks where assignment_id = p_assignment;
  if not found then
    raise exception 'Šim uzdevumam nav SQL pārbaudes.' using errcode = 'P0001';
  end if;
  if not vaibo_text_ok(p_query, 1, 20000, true) then
    raise exception 'Vaicājumam jābūt no 1 līdz 20000 zīmēm.' using errcode = 'P0001';
  end if;
  if not vaibo_sql_result_ok(p_result) or pg_column_size(p_result) > 262144 then
    raise exception 'Rezultāts: 1 līdz 100 kolonnas, līdz 500 rindām, šūnā līdz 1001 zīmei, kopā līdz 256 KB.'
      using errcode = 'P0001';
  end if;

  -- Profila rinda sakārto vienlaicīgus pieprasījumus (kā assignment_submit).
  perform 1 from profiles where id = p_user for no key update;
  delete from assignment_sql_check_log where user_id = p_user and created_at < now() - c_window;
  if (select count(*) from assignment_sql_check_log where user_id = p_user) >= c_limit then
    raise exception 'Pārāk daudz pārbaužu. Pamēģini pēc 10 minūtēm.' using errcode = 'P0001';
  end if;
  insert into assignment_sql_check_log (user_id) values (p_user);

  if p_result -> 'columns' <> k.expected -> 'columns' then
    v_reason := 'columns';
  elsif jsonb_array_length(p_result -> 'rows') <> jsonb_array_length(k.expected -> 'rows') then
    v_reason := 'row_count';
  elsif k.ordered and p_result -> 'rows' <> k.expected -> 'rows' then
    v_reason := 'rows';
  elsif not k.ordered and vaibo_sql_rows_sorted(p_result -> 'rows') <> vaibo_sql_rows_sorted(k.expected -> 'rows') then
    v_reason := 'rows';
  end if;

  if v_reason is null then
    v_status := assignment_submit(p_user, p_assignment, left(p_query, 2000), null, null);
  end if;
  return jsonb_build_object('passed', v_reason is null, 'reason', v_reason, 'status', v_status);
end $$;

revoke execute on function vaibo_sql_result_ok(jsonb), vaibo_assignment_sql_checks_class_only(),
  vaibo_set_sql_check(uuid, uuid, text, jsonb, boolean), vaibo_clear_sql_check(uuid, uuid),
  vaibo_sql_check_expected(uuid, uuid), vaibo_sql_check_setup(uuid, uuid), vaibo_sql_rows_sorted(jsonb),
  vaibo_check_sql_assignment(uuid, uuid, text, jsonb) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on assignment_sql_checks, assignment_sql_check_log from anon, authenticated';
    execute 'revoke all on sequence assignment_sql_check_log_id_seq from anon, authenticated';
    execute 'revoke execute on function vaibo_sql_result_ok(jsonb), vaibo_assignment_sql_checks_class_only(),
      vaibo_set_sql_check(uuid, uuid, text, jsonb, boolean), vaibo_clear_sql_check(uuid, uuid),
      vaibo_sql_check_expected(uuid, uuid), vaibo_sql_check_setup(uuid, uuid), vaibo_sql_rows_sorted(jsonb),
      vaibo_check_sql_assignment(uuid, uuid, text, jsonb) from anon, authenticated';
  end if;
end $$;

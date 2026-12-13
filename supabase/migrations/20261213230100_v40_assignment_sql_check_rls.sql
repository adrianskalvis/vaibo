-- v40: klases SQL uzdevuma pārbaude pārlūkam. TIKAI Supabase (auth.uid(), require_uid, lomas anon un authenticated).
-- Palaid pēc 20261213230000_v40_assignment_sql_check_core.sql. Atkārtota palaišana ir droša.
--   1. assignment_sql_checks un assignment_sql_check_log: RLS ieslēgts, politiku nav, tiesību pārlūkam nav.
--      expected skolēns nevar nolasīt pat tiešā SELECT. Lasa un raksta tikai rpc_* zemāk.
--   2. rpc_set_sql_check, rpc_clear_sql_check, rpc_sql_check_expected: tikai klases skolotājs.
--      rpc_sql_check_setup: klases biedrs vai globālais administrators. rpc_check_sql_assignment: skolēns.
--   3. Visas rpc_* tikai authenticated. vaibo_* tikai service_role.

alter table assignment_sql_checks enable row level security;
alter table assignment_sql_check_log enable row level security;
revoke all on assignment_sql_checks, assignment_sql_check_log from public, anon, authenticated;
revoke all on sequence assignment_sql_check_log_id_seq from public, anon, authenticated;

create or replace function rpc_set_sql_check(p_assignment uuid, p_setup text, p_expected jsonb, p_ordered boolean)
returns void
language sql security definer set search_path = public, pg_temp as $$
  select vaibo_set_sql_check(require_uid(), p_assignment, p_setup, p_expected, p_ordered)
$$;

create or replace function rpc_clear_sql_check(p_assignment uuid) returns void
language sql security definer set search_path = public, pg_temp as $$
  select vaibo_clear_sql_check(require_uid(), p_assignment)
$$;

create or replace function rpc_sql_check_setup(p_assignment uuid) returns table (setup_sql text, ordered boolean)
language sql stable security definer set search_path = public, pg_temp as $$
  select * from vaibo_sql_check_setup(auth.uid(), p_assignment)
$$;

create or replace function rpc_sql_check_expected(p_assignment uuid) returns jsonb
language sql security definer set search_path = public, pg_temp as $$
  select vaibo_sql_check_expected(require_uid(), p_assignment)
$$;

create or replace function rpc_check_sql_assignment(p_assignment uuid, p_query text, p_result jsonb) returns jsonb
language sql security definer set search_path = public, pg_temp as $$
  select vaibo_check_sql_assignment(require_uid(), p_assignment, p_query, p_result)
$$;

revoke execute on function rpc_set_sql_check(uuid, text, jsonb, boolean), rpc_clear_sql_check(uuid),
  rpc_sql_check_setup(uuid), rpc_sql_check_expected(uuid), rpc_check_sql_assignment(uuid, text, jsonb) from public, anon;
grant execute on function rpc_set_sql_check(uuid, text, jsonb, boolean), rpc_clear_sql_check(uuid),
  rpc_sql_check_setup(uuid), rpc_sql_check_expected(uuid), rpc_check_sql_assignment(uuid, text, jsonb) to authenticated;

revoke execute on function vaibo_sql_result_ok(jsonb), vaibo_assignment_sql_checks_class_only(),
  vaibo_set_sql_check(uuid, uuid, text, jsonb, boolean), vaibo_clear_sql_check(uuid, uuid),
  vaibo_sql_check_expected(uuid, uuid), vaibo_sql_check_setup(uuid, uuid), vaibo_sql_rows_sorted(jsonb),
  vaibo_check_sql_assignment(uuid, uuid, text, jsonb) from public, anon, authenticated;
grant execute on function vaibo_sql_result_ok(jsonb), vaibo_set_sql_check(uuid, uuid, text, jsonb, boolean),
  vaibo_clear_sql_check(uuid, uuid), vaibo_sql_check_expected(uuid, uuid), vaibo_sql_check_setup(uuid, uuid),
  vaibo_sql_rows_sorted(jsonb), vaibo_check_sql_assignment(uuid, uuid, text, jsonb) to service_role;
grant select, insert, update, delete on assignment_sql_checks, assignment_sql_check_log to service_role;
grant usage on sequence assignment_sql_check_log_id_seq to service_role;

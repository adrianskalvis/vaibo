-- v39: Compilo SQL statuss pārlūkam. TIKAI Supabase (auth.uid(), require_uid, lomas anon un authenticated).
-- Palaid pēc 20261213220000_v39_compilo_sql_status_core.sql. Atkārtota palaišana ir droša.
--   1. compilo_sql_status: RLS ieslēgts. Lasa tikai savu rindu (read_own_compilo_sql_status).
--      Rakstīšanas tiesību pārlūkam nav: tikai rpc_save_compilo_sql_status un rpc_clear_compilo_sql_status.
--   2. rpc_class_sql_status(p_club): klases skolotājs vai globālais administrators redz skolēnu statusus.
--   3. Visas rpc_* tikai authenticated. vaibo_* tikai service_role.

alter table compilo_sql_status enable row level security;
revoke all on compilo_sql_status from public, anon, authenticated;
grant select on compilo_sql_status to authenticated;

drop policy if exists read_own_compilo_sql_status on compilo_sql_status;
create policy read_own_compilo_sql_status on compilo_sql_status for select to authenticated
  using (user_id = auth.uid());

create or replace function rpc_save_compilo_sql_status(p_tables jsonb, p_queries jsonb) returns void
language sql security definer set search_path = public, pg_temp as $$
  select vaibo_save_compilo_sql_status(require_uid(), p_tables, p_queries)
$$;

create or replace function rpc_clear_compilo_sql_status() returns void
language sql security definer set search_path = public, pg_temp as $$
  select vaibo_clear_compilo_sql_status(require_uid())
$$;

create or replace function rpc_class_sql_status(p_club uuid)
returns table (user_id uuid, username text, display_name text, avatar_url text,
               tables jsonb, queries jsonb, updated_at timestamptz)
language sql stable security definer set search_path = public, pg_temp as $$
  select * from vaibo_class_sql_status(p_club, auth.uid())
$$;

revoke execute on function rpc_save_compilo_sql_status(jsonb, jsonb), rpc_clear_compilo_sql_status(),
  rpc_class_sql_status(uuid) from public, anon;
grant execute on function rpc_save_compilo_sql_status(jsonb, jsonb), rpc_clear_compilo_sql_status(),
  rpc_class_sql_status(uuid) to authenticated;

revoke execute on function vaibo_compilo_sql_status_ok(jsonb, jsonb),
  vaibo_save_compilo_sql_status(uuid, jsonb, jsonb), vaibo_clear_compilo_sql_status(uuid),
  vaibo_class_sql_status(uuid, uuid) from public, anon, authenticated;
grant execute on function vaibo_compilo_sql_status_ok(jsonb, jsonb),
  vaibo_save_compilo_sql_status(uuid, jsonb, jsonb), vaibo_clear_compilo_sql_status(uuid),
  vaibo_class_sql_status(uuid, uuid) to service_role;
grant select, insert, update, delete on compilo_sql_status to service_role;

-- v40b (punkts 32, drošības audits 13.12.): uzdevumu ar SQL pārbaudi iesniedz tikai pārbaude.
-- Agrāk skolēns varēja izsaukt rpc_submit_assignment ar jebkuru tekstu, un skolotājs to neatšķīra no pārbaudīta darba.
-- Tagad rpc_submit_assignment atsaka, ja uzdevumam ir assignment_sql_checks rinda. vaibo_check_sql_assignment
-- sauc assignment_submit tieši (ne caur rpc_*), tāpēc iesniegums uzdevumā ar pārbaudi nozīmē, ka pārbaude izieta.
-- Atsaukšana (rpc_unsubmit_assignment) paliek atļauta. Atkārtota palaišana ir droša.

create or replace function rpc_submit_assignment(
  p_assignment uuid, p_body text default null, p_link_url text default null, p_attachment uuid default null
) returns text
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_user uuid := require_uid();
begin
  if exists (select 1 from assignment_sql_checks where assignment_id = p_assignment) then
    raise exception 'Šo uzdevumu iesniedz poga "Pārbaudīt atbildi" SQL logā.' using errcode = 'P0001';
  end if;
  return assignment_submit(v_user, p_assignment, p_body, p_link_url, p_attachment);
end $$;

revoke execute on function rpc_submit_assignment(uuid, text, text, uuid) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke execute on function rpc_submit_assignment(uuid, text, text, uuid) from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant execute on function rpc_submit_assignment(uuid, text, text, uuid) to authenticated';
  end if;
end $$;

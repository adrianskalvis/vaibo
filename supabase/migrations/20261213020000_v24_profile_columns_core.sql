-- v24: profila privātās kolonnas (BACKLOG K, Nakts 3 cikls 3).
-- read_profiles ir `using (true)` un kolonnu tiesību nebija. Ienācis lietotājs varēja nolasīt cita
-- discord_id, is_minor, last_quest_date, onboarded_at un theme. Ar discord_id svešinieks atrod
-- nepilngadīgā Discord kontu. Tiesības (v24 rls fails) atstāj publiskās kolonnas, savu pilno rindu
-- lietotājs dabū ar rpc_me.

create or replace function rpc_me() returns setof profiles
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  return query select * from profiles where id = auth.uid();
end $$;

-- v9: balsojuma trigeris raksta posts.score ar funkcijas īpašnieka tiesībām.
-- Iemesls: v9_column_grants_rls.sql atņem lietotājam tiesības mainīt posts.score (rls-attack atrada,
-- ka lietotājs varēja ielikt savai tēmai score = 9999). Trigeris strādāja ar lietotāja tiesībām,
-- tāpēc bez security definer balsošana pēc tam kristu.
create or replace function update_post_score() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update posts set score = (select coalesce(sum(value), 0) from votes where post_id = coalesce(new.post_id, old.post_id))
  where id = coalesce(new.post_id, old.post_id);
  return null;
end $$;

revoke execute on function update_post_score() from public;

-- complete_quest nav security definer, bet vienots search_path kā citām funkcijām (drosibas-audits, cikls 3).
alter function complete_quest(uuid, uuid) set search_path = public;

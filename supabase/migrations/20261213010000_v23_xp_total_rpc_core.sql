-- v23: līmenis citu profilā un profila kartītē (BACKLOG punkts 25).
-- xp_total(uuid) ir tikai service_role (v2). Lapa /u/[segvārds] to sauca ar lietotāja sesiju, saņēma 42501
-- un rādīja 1. līmeni visiem. rpc_xp_total dod tikai nopelnīto XP summu, ko līmenis un tā josla tik un tā atklāj.
-- Atlikumu (profiles.xp) un xp_events rindas tā nerāda. Viesim nav, ienākušam ir (require_uid).

create or replace function rpc_xp_total(p_user uuid) returns integer
language plpgsql stable security definer set search_path = public, pg_temp as $$
begin
  perform require_uid();
  return xp_total(p_user);
end $$;

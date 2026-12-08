-- v16: Storage tīrīšana, 1. daļa (BACKLOG K, cikls 18). Darbojas gan Supabase, gan tīrā PostgreSQL 16.
-- Faila rindas, kuras var izdzēst. Pašus objektus dzēš scripts/storage-gc.ts ar service role caur Storage API.
-- Storage objektus bez rindas atrod 20261208070100_v16_storage_gc_rls.sql (tikai Supabase, storage shēma).
--
-- Kad faila rinda tiek dzēsta:
--   1. Fails nekad netika pievienots ziņai, atbildei vai tēmai, un kopš augšupielādes pagājušas vismaz 24 stundas.
--      Tie ir melnraksti (fails pievienots, ziņa nenosūtīta) un faili no izdzēstām atbildēm un tēmām.
--   2. Fails ir izdzēstā ziņā, kopš dzēšanas pagājušas vismaz 30 dienas, un par ziņu nav atvērta ziņojuma.
--      Līdz tam izdzēstas ziņas failu redz globālais administrators (attachment_visible), lai var izskatīt ziņojumus.
-- 24 stundas: augšupielādes limits skaita objektus diennaktī. Agrāka dzēšana ļautu limitu apiet.

create or replace function attachment_gc_reason(
  p_attachment   uuid,
  p_unlinked_age interval,
  p_deleted_age  interval
) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when a.created_at < now() - p_unlinked_age and not attachment_in_use(a.id) then 'unlinked'
    when exists (
      select 1 from messages m
      where m.attachment_id = a.id
        and m.deleted_at is not null
        and m.deleted_at < now() - p_deleted_age
        and not exists (select 1 from reports r
                        where r.target_type = 'message' and r.target_id = m.id and r.status = 'open')
    ) then 'deleted_message'
  end
  from attachments a
  where a.id = p_attachment
$$;

-- Saraksts skatīšanai (npm run storage:gc bez --apply). Neko nemaina.
create or replace function attachments_gc_candidates(
  p_unlinked_age interval default interval '24 hours',
  p_deleted_age  interval default interval '30 days'
) returns table (id uuid, path text, reason text)
language sql stable security definer set search_path = public, pg_temp as $$
  select a.id, a.path, r.reason
  from attachments a
  cross join lateral (select attachment_gc_reason(a.id, p_unlinked_age, p_deleted_age) as reason) r
  where r.reason is not null
$$;

-- Dzēšana. Katru rindu vispirms aizslēdz (tas pats FOR UPDATE, ko lieto guard_attachment_link) un pārbauda
-- vēlreiz jaunā vaicājumā. Ja ziņa ar šo failu tika nosūtīta, kamēr tīrīšana gaidīja, fails paliek.
-- Atgriež tikai izdzēsto rindu ceļus: Storage objektus skripts dzēš tikai tiem.
-- Vecumus nevar samazināt: tīrīšana nekad nedzēš failu, kas jaunāks par 24 h vai ziņu, kas izdzēsta pirms mazāk nekā 30 dienām.
create or replace function attachments_gc_delete(
  p_unlinked_age interval default interval '24 hours',
  p_deleted_age  interval default interval '30 days'
) returns table (id uuid, path text, reason text)
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c        record;
  v_reason text;
  v_path   text;
begin
  if p_unlinked_age < interval '24 hours' or p_deleted_age < interval '30 days' then
    raise exception 'Tīrīšanas vecums ir par mazu';
  end if;
  for c in select g.id from attachments_gc_candidates(p_unlinked_age, p_deleted_age) g loop
    perform 1 from attachments a where a.id = c.id for update;
    if not found then
      continue;
    end if;
    v_reason := attachment_gc_reason(c.id, p_unlinked_age, p_deleted_age);
    if v_reason is null then
      continue;
    end if;
    delete from attachments a where a.id = c.id returning a.path into v_path;
    id := c.id;
    path := v_path;
    reason := v_reason;
    return next;
  end loop;
end $$;

-- Pārlūks šīs nesauc. Supabase pusē tiesības dod tikai service_role (rls fails).
revoke execute on function attachment_gc_reason(uuid, interval, interval) from public;
revoke execute on function attachments_gc_candidates(interval, interval) from public;
revoke execute on function attachments_gc_delete(interval, interval) from public;

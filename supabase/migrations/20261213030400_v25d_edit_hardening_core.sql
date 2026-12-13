-- v25d (drosibas-audits punktam 26): labošanas noteikumi.
-- 1. Ziņas labojums saglabā iepriekšējo tekstu moderation_archive. Citādi autors var pārlabot jau pārsūtītu
--    ziņu aizskarošā, un administrators neredz, kas tur bija.
-- 2. Vienu ziņu labot var ne biežāk kā reizi 5 sekundēs: katrs labojums caur Realtime aiziet visam kanālam.
create or replace function guard_message_forward_update() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := vaibo_jwt_sub();
begin
  if new.forwarded_from is distinct from old.forwarded_from then
    raise exception 'Ziņai var mainīt tikai tekstu vai to dzēst';
  end if;
  if old.forwarded_from is not null and new.body is not null then
    raise exception 'Pārsūtītu ziņu labot nevar';
  end if;
  if new.body is distinct from old.body and new.deleted_at is null then
    if v_uid is not null and v_uid <> old.author_id then
      raise exception 'Labot var tikai savu ziņu';
    end if;
    if old.edited_at is not null and old.edited_at > now() - interval '5 seconds' then
      raise exception 'Pārāk ātri. Pagaidi 5 sekundes.';
    end if;
    if old.body is not null then
      insert into moderation_archive (target_type, target_id, body, deleted_by)
      values ('message', old.id, old.body, null);
    end if;
  end if;
  return new;
end $$;

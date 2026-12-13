-- v25b: ziņas dzēsējs arhīvā no JWT. v18b lasīja tikai request.jwt.claim.sub, bet PostgREST Supabase
-- liek request.jwt.claims (JSON). Tāpēc moderation_archive.deleted_by Supabase bija tukšs.
-- vaibo_jwt_sub() (v20b) lasa abus. Pārējā guard_message_update loģika nav mainīta.
create or replace function guard_message_update() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.channel_id <> old.channel_id or new.author_id <> old.author_id
     or new.created_at <> old.created_at or new.is_demo <> old.is_demo
     or (new.reply_to is distinct from old.reply_to and new.reply_to is not null) then
    raise exception 'Ziņai var mainīt tikai tekstu vai to dzēst';
  end if;
  -- Uzlīmi un GIF nemaina. Vienīgais izņēmums ir dzēšana, kas tos noņem pati (zemāk).
  if new.sticker_id is distinct from old.sticker_id or new.gif_id is distinct from old.gif_id then
    raise exception 'Ziņai var mainīt tikai tekstu vai to dzēst';
  end if;
  if old.deleted_at is not null and new.deleted_at is null then
    raise exception 'Izdzēstu ziņu nevar atjaunot';
  end if;
  if old.deleted_at is not null and new.body is not null then
    raise exception 'Izdzēstu ziņu nevar labot';
  end if;
  if old.deleted_at is null and new.deleted_at is not null then
    if old.body is not null or old.gif_id is not null or old.sticker_id is not null then
      insert into moderation_archive (target_type, target_id, body, gif_id, sticker_id, deleted_by)
      values ('message', old.id, old.body, old.gif_id, old.sticker_id, vaibo_jwt_sub());
    end if;
    new.body := null;
    new.gif_id := null;
    new.sticker_id := null;
    return new;
  end if;
  if new.body is distinct from old.body then
    new.edited_at := now();
  end if;
  return new;
end $$;

-- v25 ciklā uzliktās funkcijas ar to pašu labojumu (v25 fails Supabase jau bija palaists).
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
  if new.body is distinct from old.body and new.deleted_at is null
     and v_uid is not null and v_uid <> old.author_id then
    raise exception 'Labot var tikai savu ziņu';
  end if;
  return new;
end $$;

create or replace function check_channel_pin() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_count integer;
begin
  if not exists (select 1 from messages
                 where id = new.message_id and channel_id = new.channel_id and deleted_at is null) then
    raise exception 'Piespraust var tikai šī kanāla ziņu';
  end if;
  perform 1 from channels where id = new.channel_id for update;
  select count(*) into v_count from channel_pins where channel_id = new.channel_id;
  if v_count >= 50 then
    raise exception 'Kanālā jau ir 50 piespraustas ziņas. Vispirms atsprauž kādu.';
  end if;
  new.pinned_by := vaibo_jwt_sub();
  new.pinned_at := now();
  return new;
end $$;

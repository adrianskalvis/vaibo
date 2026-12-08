-- v18b (cikls 21, drosibas-audits augsts): izdzēstas čata ziņas teksts vairs nav lasāms.
-- Bija: ziņas dzēšana (autors, kapteinis vai rpc_moderate_report) mainīja tikai deleted_at. read_messages
-- izdzēstās ziņas nefiltrē (čatā vajag vietturi "ziņa izdzēsta"), tāpēc teksts palika lasāms ar REST,
-- lapas datos un Realtime UPDATE notikumā.
-- Tagad: dzēšot ziņu, teksts, GIF un uzlīme pāriet uz moderation_archive (lasa tikai globālais administrators,
-- ziņojumu izskatīšanai), un ziņas rindā tie kļūst null. Fails paliek attachment_id: to slēpj attachment_visible
-- un tīra storage GC (v16, v18).

create table if not exists moderation_archive (
  id          bigint generated always as identity primary key,
  target_type text not null check (target_type in ('message')),
  target_id   uuid not null,
  body        text,
  gif_id      text,
  sticker_id  uuid,
  deleted_by  uuid references profiles(id) on delete set null,
  archived_at timestamptz not null default now()
);
create index if not exists moderation_archive_target on moderation_archive (target_type, target_id);
alter table moderation_archive enable row level security;

-- Trigera funkcija ir security definer, lai tā var rakstīt arhīvā. Tieši to izsaukt nevar (returns trigger).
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
      values ('message', old.id, old.body, old.gif_id, old.sticker_id,
              nullif(current_setting('request.jwt.claim.sub', true), '')::uuid);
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

-- Jau izdzēstās ziņas: saturs uz arhīvu (deleted_by nav zināms). Trigeris šeit ļautu tikai body = null,
-- tāpēc tas uz brīdi izslēgts šajā transakcijā.
insert into moderation_archive (target_type, target_id, body, gif_id, sticker_id, archived_at)
select 'message', id, body, gif_id, sticker_id, deleted_at
from messages
where deleted_at is not null and (body is not null or gif_id is not null or sticker_id is not null)
  and not exists (select 1 from moderation_archive a where a.target_type = 'message' and a.target_id = messages.id);

alter table messages disable trigger messages_guard_update;
update messages set body = null, gif_id = null, sticker_id = null
where deleted_at is not null and (body is not null or gif_id is not null or sticker_id is not null);
alter table messages enable trigger messages_guard_update;

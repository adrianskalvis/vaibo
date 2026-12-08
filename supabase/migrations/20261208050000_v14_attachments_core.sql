-- v14: faili čatā un forumā (BACKLOG 5).
-- Darbojas gan Supabase, gan tīrā PostgreSQL 16. Storage spainis, politikas un tiesības: 20261208050100_v14_attachments_rls.sql.
--   1. attachments: viena rinda katram augšupielādētam failam. Rindu ieraksta tikai serveris (service role)
--      pēc tam, kad tas failu nolasījis, pārbaudījis tipu pēc pirmajiem baitiem un EXIF neesamību.
--   2. messages.attachment_id, comments.attachment_id, posts.attachment_id: viens fails vienam ierakstam.
--   3. Trigeris: failu var pievienot tikai tā augšupielādētājs, tikai tās pašas grupas ierakstam un tikai vienreiz.
--   4. attachment_visible: kurš drīkst redzēt failu. Storage politika to sauc ar auth.uid().

-- ============================================================
-- 1. Faili
-- ============================================================
-- path ir Storage objekta nosaukums: {club_id}/{uploader_id}/{uuid}.{ext}. Nosaukumu izdomā pārlūks pēc šī parauga,
-- serveris to pārbauda. file_name ir tikai rādīšanai, bez slīpsvītrām un vadības zīmēm.
create table if not exists attachments (
  id           uuid primary key default gen_random_uuid(),
  uploader_id  uuid not null references profiles(id) on delete cascade,
  club_id      uuid not null references clubs(id) on delete cascade,
  path         text not null unique
               check (path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{1,5}$'),
  file_name    text not null
               check (char_length(file_name) between 1 and 120 and file_name !~ '[/\\<>:"|?*[:cntrl:]]'
                      and file_name !~ U&'[\200E\200F\202A-\202E\2066-\2069]'),
  mime_type    text not null check (mime_type in (
                 'image/png', 'image/jpeg', 'image/webp', 'image/gif',
                 'application/pdf', 'text/plain', 'application/zip', 'application/json')),
  size_bytes   integer not null check (size_bytes between 1 and 10485760),
  width        smallint check (width between 1 and 10000),
  height       smallint check (height between 1 and 10000),
  created_at   timestamptz not null default now(),
  is_demo      boolean not null default false,
  check ((width is null) = (height is null)),
  check (mime_type like 'image/%' or width is null),
  -- Ceļa pirmās divas daļas ir grupa un augšupielādētājs. Tā Storage politika pārbauda mapi bez tabulas.
  check (path like club_id::text || '/' || uploader_id::text || '/%')
);
create index if not exists attachments_uploader_created on attachments (uploader_id, created_at desc);
alter table attachments enable row level security;

-- ============================================================
-- 2. Saites uz failu
-- ============================================================
-- Dzēšot faila rindu, ieraksts paliek bez faila.
alter table messages add column if not exists attachment_id uuid references attachments(id) on delete set null;
alter table comments add column if not exists attachment_id uuid references attachments(id) on delete set null;
alter table posts    add column if not exists attachment_id uuid references attachments(id) on delete set null;
create unique index if not exists messages_attachment_once on messages (attachment_id) where attachment_id is not null;
create unique index if not exists comments_attachment_once on comments (attachment_id) where attachment_id is not null;
create unique index if not exists posts_attachment_once    on posts    (attachment_id) where attachment_id is not null;

-- Ziņai un atbildei pietiek ar failu bez teksta. Izdzēsta ziņa var palikt tukša (fails izdzēsts, skat. guard_attachment_link).
alter table messages drop constraint if exists messages_has_content;
alter table messages add constraint messages_has_content
  check (coalesce(char_length(trim(body)), 0) > 0 or sticker_id is not null or gif_id is not null
         or attachment_id is not null or deleted_at is not null);

alter table comments drop constraint if exists comments_has_content;
alter table comments add constraint comments_has_content
  check (char_length(trim(body)) > 0 or gif_id is not null or attachment_id is not null);

-- ============================================================
-- 3. Kurš fails kuram ierakstam der
-- ============================================================
-- Unikālie indeksi sargā katru tabulu atsevišķi. Šī funkcija sargā starp tabulām (ziņa un tēma ar to pašu failu).
create or replace function attachment_in_use(p_attachment uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from messages where attachment_id = p_attachment)
      or exists (select 1 from comments where attachment_id = p_attachment)
      or exists (select 1 from posts where attachment_id = p_attachment)
$$;

create or replace function guard_attachment_link() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_club uuid;
  a      attachments;
begin
  if tg_op = 'UPDATE' then
    if new.attachment_id is not distinct from old.attachment_id then
      return new;
    end if;
    -- Ārējās atslēgas "on delete set null": faila rinda jau izdzēsta (serveris vai demo dzēšana), ieraksts paliek bez faila.
    if new.attachment_id is null and not exists (select 1 from attachments where id = old.attachment_id) then
      -- Ziņa, kurā bija tikai fails, kļūst par izdzēstu ziņu. Atbilde, kurā bija tikai fails, saka, ka fails izdzēsts.
      if tg_table_name = 'messages' and coalesce(char_length(trim(new.body)), 0) = 0
         and new.sticker_id is null and new.gif_id is null then
        new.deleted_at := coalesce(new.deleted_at, now());
      elsif tg_table_name = 'comments' and char_length(trim(new.body)) = 0 and new.gif_id is null then
        new.body := 'Fails izdzēsts.';
      end if;
      return new;
    end if;
    raise exception 'Failu pēc nosūtīšanas nevar nomainīt';
  end if;
  if new.attachment_id is null then
    return new;
  end if;

  if tg_table_name = 'messages' then
    select club_id into v_club from channels where id = new.channel_id;
  elsif tg_table_name = 'comments' then
    select club_id into v_club from posts where id = new.post_id;
  else
    v_club := new.club_id;
  end if;

  -- FOR UPDATE: divi vienlaicīgi ieraksti ar vienu failu iet pēc kārtas, otrais redz pirmo.
  select * into a from attachments where id = new.attachment_id for update;
  if not found or a.uploader_id <> new.author_id or a.club_id is distinct from v_club then
    raise exception 'Šo failu šeit pievienot nevar';
  end if;
  if attachment_in_use(new.attachment_id) then
    raise exception 'Šo failu jau pievienoji citur';
  end if;
  return new;
end $$;

drop trigger if exists messages_attachment_link on messages;
create trigger messages_attachment_link before insert or update of attachment_id on messages
for each row execute function guard_attachment_link();
drop trigger if exists comments_attachment_link on comments;
create trigger comments_attachment_link before insert or update of attachment_id on comments
for each row execute function guard_attachment_link();
drop trigger if exists posts_attachment_link on posts;
create trigger posts_attachment_link before insert or update of attachment_id on posts
for each row execute function guard_attachment_link();

-- ============================================================
-- 4. Kurš drīkst redzēt failu
-- ============================================================
-- Tas pats, kas drīkst redzēt ierakstu:
--   ziņu redz grupas lasītāji ar kontu (čats viesim ir slēgts), izdzēstas ziņas failu tikai globālais administrators;
--   tēmu un atbildi redz grupas lasītāji, publiskā grupā arī viesis (p_user ir null);
--   vēl nepievienotu failu redz tikai augšupielādētājs (priekšskatījums pirms sūtīšanas).
-- auth.uid() ir tikai Supabase, tāpēc lietotājs nāk kā parametrs. Pārlūks šo funkciju saukt nevar (rls failā revoke).
create or replace function attachment_visible(p_attachment uuid, p_user uuid) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  a          attachments;
  v_admin    boolean;
  v_readable boolean;
begin
  select * into a from attachments where id = p_attachment;
  if not found then
    return false;
  end if;
  if p_user is not null and a.uploader_id = p_user then
    return true;
  end if;
  v_admin := p_user is not null and exists (select 1 from profiles where id = p_user and is_global_admin);
  v_readable := v_admin
    or exists (select 1 from clubs where id = a.club_id and visibility = 'public')
    or (p_user is not null and exists (select 1 from club_members where club_id = a.club_id and user_id = p_user));
  if not v_readable then
    return false;
  end if;
  return exists (select 1 from messages where attachment_id = p_attachment and p_user is not null
                   and (deleted_at is null or v_admin))
      or exists (select 1 from comments where attachment_id = p_attachment)
      or exists (select 1 from posts where attachment_id = p_attachment);
end $$;

-- ============================================================
-- 5. Izdzēstu ziņu nevar atjaunot
-- ============================================================
-- Kā v12, plus: deleted_at no vērtības atpakaļ uz null aizliegts (drošības audits cikls 7: administrators izdzēš
-- ziņu ar attēlu, autors ar PATCH deleted_at = null to atgrieztu).
create or replace function guard_message_update() returns trigger
language plpgsql as $$
begin
  if new.channel_id <> old.channel_id or new.author_id <> old.author_id
     or new.sticker_id is distinct from old.sticker_id or new.created_at <> old.created_at
     or new.is_demo <> old.is_demo
     or new.gif_id is distinct from old.gif_id
     or (new.reply_to is distinct from old.reply_to and new.reply_to is not null) then
    raise exception 'Ziņai var mainīt tikai tekstu vai to dzēst';
  end if;
  if old.deleted_at is not null and new.deleted_at is null then
    raise exception 'Izdzēstu ziņu nevar atjaunot';
  end if;
  if new.body is distinct from old.body then
    new.edited_at := now();
  end if;
  return new;
end $$;

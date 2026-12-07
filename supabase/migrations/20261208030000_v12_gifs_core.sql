-- v12: GIF ziņās, tēmās un atbildēs (BACKLOG 4).
-- Darbojas gan Supabase, gan tīrā PostgreSQL 16. Politikas un tiesības: 20261208030100_v12_gifs_rls.sql.
--   1. giphy_gifs: pārbaudīto GIPHY GIF kešatmiņa. Rindas raksta tikai serveris (service role) pēc GIPHY API pārbaudes.
--   2. messages.gif_id, comments.gif_id, posts.gif_id: FK uz giphy_gifs, tāpēc der tikai pārbaudīts GIF.
--   3. Ziņai un atbildei pietiek ar GIF bez teksta. Ziņas GIF pēc nosūtīšanas nemaina.

-- ============================================================
-- 1. Pārbaudītie GIF
-- ============================================================
-- id ir GIPHY ID: tikai burti un cipari, lai no tā var droši salikt media.giphy.com adresi.
-- rating tikai g un pg: lietotāji ir nepilngadīgi.
create table if not exists giphy_gifs (
  id          text primary key check (id ~ '^[A-Za-z0-9]{5,40}$'),
  title       text not null default '' check (char_length(title) <= 140),
  width       smallint not null check (width between 1 and 4000),
  height      smallint not null check (height between 1 and 4000),
  rating      text not null check (rating in ('g', 'pg')),
  created_at  timestamptz not null default now()
);
alter table giphy_gifs enable row level security;

-- ============================================================
-- 2. Ziņas
-- ============================================================
-- Bez kaskādes: GIF rindu, uz kuru atsaucas ziņa, izdzēst nevar.
alter table messages add column if not exists gif_id text references giphy_gifs(id);

-- v2 nenosauktā pārbaude (messages_check) prasīja tekstu vai uzlīmi. Tagad der arī tikai GIF.
alter table messages drop constraint if exists messages_check;
alter table messages drop constraint if exists messages_has_content;
alter table messages add constraint messages_has_content
  check (coalesce(char_length(trim(body)), 0) > 0 or sticker_id is not null or gif_id is not null);

-- Kā v2 (20261207100000_v2_core.sql), plus gif_id nemainās.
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
  if new.body is distinct from old.body then
    new.edited_at := now();
  end if;
  return new;
end $$;

-- ============================================================
-- 3. Atbildes
-- ============================================================
-- body paliek not null. Tukšs teksts der tikai kopā ar GIF.
alter table comments add column if not exists gif_id text references giphy_gifs(id);
alter table comments drop constraint if exists comments_has_content;
alter table comments add constraint comments_has_content
  check (char_length(trim(body)) > 0 or gif_id is not null);

-- ============================================================
-- 4. Tēmas
-- ============================================================
-- Vecā posts.gif_url paliek neskarta (netiek lietota).
alter table posts add column if not exists gif_id text references giphy_gifs(id);

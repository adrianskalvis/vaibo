-- v25 (punkts 26): ziņas izvēlne. Pārsūtīšana, "Saglabāt sev", piespraustās ziņas, foruma labošana.
-- Politikas un RPC ir 20261213030100_v25_message_menu_rls.sql.

-- ============================================================
-- 1. Pārsūtīšana
-- ============================================================
-- Pārsūtīta ziņa ir jauna ziņa ar norādi uz oriģinālu. Saturu tā nekopē: lasītājs redz oriģinālu.
-- Tāpēc izdzēsts oriģināls pazūd arī no pārsūtītajām ziņām. Cascade: oriģinālu dzēš pa īstam tikai
-- demo tīrīšana un grupas dzēšana.
alter table messages add column if not exists forwarded_from uuid references messages(id) on delete cascade;
create index if not exists messages_forwarded_from on messages (forwarded_from) where forwarded_from is not null;

alter table messages drop constraint if exists messages_has_content;
alter table messages add constraint messages_has_content
  check (coalesce(char_length(trim(body)), 0) > 0 or sticker_id is not null or gif_id is not null
         or attachment_id is not null or forwarded_from is not null or deleted_at is not null);

-- Ko drīkst pārsūtīt:
--   oriģināls eksistē un nav izdzēsts; pārsūtītas ziņas pārsūtīšana norāda uz pirmo oriģinālu;
--   autors drīkst oriģinālu lasīt (publiska grupa, biedrs vai globālais administrators);
--   privātas grupas ziņa paliek tajā pašā grupā;
--   pārsūtītajai ziņai nav sava satura un atbildes.
-- Rakstīšanas tiesības mērķa kanālā pārbauda politika write_message, ātrumu check_message_insert.
create or replace function check_message_forward() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  src          messages;
  v_src_club   uuid;
  v_src_public boolean;
  v_dst_club   uuid;
begin
  if new.forwarded_from is null then
    return new;
  end if;
  select * into src from messages where id = new.forwarded_from;
  if found and src.forwarded_from is not null then
    select * into src from messages where id = src.forwarded_from;
  end if;
  if not found or src.deleted_at is not null then
    raise exception 'Šo ziņu pārsūtīt nevar';
  end if;
  new.forwarded_from := src.id;

  select c.club_id, cl.visibility = 'public' into v_src_club, v_src_public
  from channels c join clubs cl on cl.id = c.club_id
  where c.id = src.channel_id;
  select club_id into v_dst_club from channels where id = new.channel_id;

  if not v_src_public
     and not exists (select 1 from club_members where club_id = v_src_club and user_id = new.author_id)
     and not exists (select 1 from profiles where id = new.author_id and is_global_admin) then
    raise exception 'Šo ziņu pārsūtīt nevar';
  end if;
  if not v_src_public and v_src_club is distinct from v_dst_club then
    raise exception 'Privātas grupas ziņu var pārsūtīt tikai tajā pašā grupā';
  end if;
  if new.body is not null or new.sticker_id is not null or new.gif_id is not null
     or new.attachment_id is not null or new.reply_to is not null then
    raise exception 'Pārsūtītai ziņai nav sava satura';
  end if;
  return new;
end $$;

drop trigger if exists messages_check_forward on messages;
create trigger messages_check_forward
before insert on messages
for each row execute function check_message_forward();

-- Pārsūtītai ziņai tekstu nepieliek arī vēlāk (grants ļauj mainīt body).
-- Tekstu labo tikai autors. Politika edit_message ļauj grupas administratoram ziņu dzēst, bet līdz v25
-- ļāva arī pārrakstīt svešu tekstu. Bez JWT (serviss, demo skripts) pārbaudi neveic.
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

drop trigger if exists messages_guard_forward_update on messages;
create trigger messages_guard_forward_update
before update on messages
for each row execute function guard_message_forward_update();

-- ============================================================
-- 2. Piespraustās ziņas
-- ============================================================
create table if not exists channel_pins (
  message_id uuid primary key references messages(id) on delete cascade,
  channel_id uuid not null references channels(id) on delete cascade,
  pinned_by  uuid references profiles(id) on delete set null,
  pinned_at  timestamptz not null default now()
);
create index if not exists channel_pins_channel on channel_pins (channel_id, pinned_at desc);
alter table channel_pins enable row level security;

-- Ziņa no tā paša kanāla, nav izdzēsta, kanālā ne vairāk kā 50. Kanāla rinda bloķēta, lai divi
-- vienlaicīgi piespraudumi nepārsniedz limitu. Kurš piesprauda, nosaka serveris.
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

drop trigger if exists channel_pins_check on channel_pins;
create trigger channel_pins_check
before insert on channel_pins
for each row execute function check_channel_pin();

-- Izdzēsta ziņa vairs nav piesprausta.
create or replace function unpin_deleted_message() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  delete from channel_pins where message_id = new.id;
  return new;
end $$;

drop trigger if exists messages_unpin_deleted on messages;
create trigger messages_unpin_deleted
after update of deleted_at on messages
for each row when (old.deleted_at is null and new.deleted_at is not null)
execute function unpin_deleted_message();

-- ============================================================
-- 3. "Saglabāt sev"
-- ============================================================
-- Personīgs saraksts. Katrā rindā tieši viena atsauce: čata ziņa, foruma tēma vai atbilde.
create table if not exists saved_items (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references profiles(id) on delete cascade,
  message_id uuid references messages(id) on delete cascade,
  post_id    uuid references posts(id) on delete cascade,
  comment_id uuid references comments(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(message_id, post_id, comment_id) = 1)
);
create unique index if not exists saved_items_message on saved_items (user_id, message_id) where message_id is not null;
create unique index if not exists saved_items_post    on saved_items (user_id, post_id)    where post_id is not null;
create unique index if not exists saved_items_comment on saved_items (user_id, comment_id) where comment_id is not null;
create index if not exists saved_items_user_created on saved_items (user_id, created_at desc);
alter table saved_items enable row level security;

-- Ne vairāk kā 500 saglabāto vienam lietotājam. Profila rinda bloķēta, lai paralēli ieraksti nepārsniedz.
create or replace function check_saved_item() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_count integer;
begin
  perform 1 from profiles where id = new.user_id for update;
  select count(*) into v_count from saved_items where user_id = new.user_id;
  if v_count >= 500 then
    raise exception 'Saglabāt var līdz 500 ierakstiem. Vispirms izdzēs kādu no saraksta.';
  end if;
  new.created_at := now();
  return new;
end $$;

drop trigger if exists saved_items_check on saved_items;
create trigger saved_items_check
before insert on saved_items
for each row execute function check_saved_item();

-- ============================================================
-- 4. Foruma labošana
-- ============================================================
alter table posts    add column if not exists edited_at timestamptz;
alter table comments add column if not exists edited_at timestamptz;

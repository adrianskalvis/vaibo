-- Vaibo v2: kodols. Līgums: docs/DB_V2.md.
-- Darbojas gan Supabase, gan tīrā PostgreSQL 16: nelieto auth.*, lomas anon/authenticated un publikācijas.
-- Trigeru funkcijas ir security definer, jo Supabase tās izsauc pārlūka lietotājs,
-- bet tās raksta tabulās, kurās pārlūks pats rakstīt nedrīkst (user_stickers, channels).

create extension if not exists pgcrypto;

-- ============================================================
-- 1. Profili
-- ============================================================
alter table profiles
  add column if not exists plus_until   timestamptz,
  add column if not exists interests    text[] not null default '{}',
  add column if not exists onboarded_at timestamptz,
  add column if not exists cover_bg     text not null default 'nakts',
  add column if not exists bio          text,
  add column if not exists is_demo      boolean not null default false;

alter table profiles
  add constraint profiles_cover_bg_check
    check (cover_bg in ('nakts','zale','kirsis','saule','debess','plume','oglis')),
  add constraint profiles_bio_check check (char_length(bio) <= 160),
  add constraint profiles_interests_check check (cardinality(interests) <= 20);

create or replace function is_plus(p_user uuid) returns boolean
language sql stable as $$
  select coalesce((select plus_until > now() from profiles where id = p_user), false)
$$;

-- ============================================================
-- 2. Grupas (tabula clubs)
-- ============================================================
alter table clubs
  add column if not exists visibility  text not null default 'public',
  add column if not exists invite_code text not null default encode(gen_random_bytes(6), 'hex'),
  add column if not exists color       text not null default 'debess',
  add column if not exists interests   text[] not null default '{}',
  add column if not exists is_demo     boolean not null default false;

alter table clubs
  add constraint clubs_visibility_check check (visibility in ('public','private')),
  add constraint clubs_invite_code_key unique (invite_code),
  add constraint clubs_color_check check (color in ('zale','kirsis','saule','debess','plume')),
  add constraint clubs_interests_check check (cardinality(interests) <= 20);

create table club_join_requests (
  club_id     uuid not null references clubs(id) on delete cascade,
  user_id     uuid not null references profiles(id) on delete cascade,
  status      text not null default 'pending' check (status in ('pending','approved','rejected')),
  handled_by  uuid references profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (club_id, user_id)
);
create index club_join_requests_pending on club_join_requests (club_id) where status = 'pending';

-- ============================================================
-- 3. Kanāli
-- ============================================================
create table channels (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references clubs(id) on delete cascade,
  kind        text not null check (kind in ('chat','forum')),
  slug        text not null check (slug ~ '^[a-z0-9-]{2,30}$'),
  name        text not null check (char_length(name) between 1 and 30),
  position    integer not null default 0,
  created_at  timestamptz not null default now(),
  unique (club_id, slug)
);

-- Jaunai grupai: #čats un #forums. Veidotājs kļūst par administratoru.
create or replace function create_club_defaults() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into channels (club_id, kind, slug, name, position)
  values (new.id, 'chat', 'cats', 'čats', 0),
         (new.id, 'forum', 'forums', 'forums', 1)
  on conflict (club_id, slug) do nothing;

  if new.created_by is not null and not new.is_main then
    insert into club_members (club_id, user_id, role)
    values (new.id, new.created_by, 'admin')
    on conflict (club_id, user_id) do update set role = 'admin';
  end if;
  return null;
end $$;

create trigger club_defaults
after insert on clubs
for each row execute function create_club_defaults();

-- Esošajām grupām aizpilda kanālus
insert into channels (club_id, kind, slug, name, position)
select c.id, v.kind, v.slug, v.name, v.position
from clubs c
cross join (values ('chat','cats','čats',0), ('forum','forums','forums',1)) as v(kind, slug, name, position)
on conflict (club_id, slug) do nothing;

-- ============================================================
-- 4. Forums: tēmas pieder foruma kanālam
-- ============================================================
alter table posts
  add column if not exists channel_id uuid references channels(id) on delete cascade,
  add column if not exists is_demo    boolean not null default false;

update posts p
   set channel_id = (select ch.id from channels ch
                     where ch.club_id = p.club_id and ch.kind = 'forum'
                     order by ch.position, ch.created_at limit 1)
 where channel_id is null;

alter table posts alter column channel_id set not null;
create index if not exists posts_channel_created on posts (channel_id, created_at desc);

create or replace function set_post_channel() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_kind text;
  v_club uuid;
begin
  if new.channel_id is null then
    select id into new.channel_id from channels
    where club_id = new.club_id and kind = 'forum'
    order by position, created_at limit 1;
    if new.channel_id is null then
      raise exception 'Grupai nav foruma kanāla';
    end if;
    return new;
  end if;

  select kind, club_id into v_kind, v_club from channels where id = new.channel_id;
  if v_kind is distinct from 'forum' or v_club is distinct from new.club_id then
    raise exception 'Tēmu var likt tikai šīs grupas foruma kanālā';
  end if;
  return new;
end $$;

create trigger posts_channel
before insert or update of channel_id, club_id on posts
for each row execute function set_post_channel();

alter table comments add column if not exists is_demo boolean not null default false;
alter table events   add column if not exists is_demo boolean not null default false;

-- ============================================================
-- 5. Uzlīmes
-- ============================================================
create table stickers (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name        text not null,
  rarity      text not null default 'parasta' check (rarity in ('parasta','reta','holo')),
  animated    boolean not null default false,
  plus_only   boolean not null default false,
  image_path  text not null
);

create table user_stickers (
  user_id     uuid not null references profiles(id) on delete cascade,
  sticker_id  uuid not null references stickers(id) on delete cascade,
  source      text not null,
  earned_at   timestamptz not null default now(),
  primary key (user_id, sticker_id)
);

-- Uz vāka var likt tikai savu uzlīmi: ārējā atslēga uz user_stickers.
create table profile_stickers (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null,
  sticker_id  uuid not null,
  x           real not null check (x between 0 and 100),
  y           real not null check (y between 0 and 100),
  rotation    real not null default 0 check (rotation between -180 and 180),
  scale       real not null default 1 check (scale between 0.5 and 2),
  z           integer not null default 0,
  unique (user_id, sticker_id),
  foreign key (user_id, sticker_id) references user_stickers (user_id, sticker_id) on delete cascade
);

-- true, ja uzlīme ir jauna. Nezināms slugs atgriež false, lai automātiskā piešķiršana
-- (trigeri) nesalauž ierakstu, ja uzlīmju fails vēl nav palaists.
create or replace function grant_sticker(p_user uuid, p_slug text, p_source text)
returns boolean
language plpgsql as $$
declare
  v_sticker stickers%rowtype;
  v_rows    integer;
begin
  select * into v_sticker from stickers where slug = p_slug;
  if not found then
    return false;
  end if;

  if v_sticker.plus_only and p_source <> 'admin' and not is_plus(p_user) then
    raise exception 'Šī uzlīme ir tikai Vaibo+ biedriem';
  end if;

  insert into user_stickers (user_id, sticker_id, source)
  values (p_user, v_sticker.id, p_source)
  on conflict (user_id, sticker_id) do nothing;

  get diagnostics v_rows = row_count;
  return v_rows > 0;
end $$;

-- ============================================================
-- 6. Čats
-- ============================================================
create table messages (
  id          uuid primary key default gen_random_uuid(),
  channel_id  uuid not null references channels(id) on delete cascade,
  author_id   uuid not null references profiles(id) on delete cascade,
  body        text check (char_length(body) <= 2000),
  sticker_id  uuid references stickers(id),
  reply_to    uuid references messages(id) on delete set null,
  created_at  timestamptz not null default now(),
  edited_at   timestamptz,
  deleted_at  timestamptz,
  is_demo     boolean not null default false,
  check (coalesce(char_length(trim(body)), 0) > 0 or sticker_id is not null)
);
create index messages_channel_created on messages (channel_id, created_at desc);
create index messages_author_created on messages (author_id, created_at desc);

create table message_reactions (
  message_id  uuid not null references messages(id) on delete cascade,
  user_id     uuid not null,
  sticker_id  uuid not null,
  created_at  timestamptz not null default now(),
  primary key (message_id, user_id, sticker_id),
  foreign key (user_id, sticker_id) references user_stickers (user_id, sticker_id) on delete cascade
);

-- Ziņa: tikai čata kanālā, tikai sava uzlīme, ne vairāk kā 10 ziņas 10 sekundēs.
create or replace function check_message_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_kind   text;
  v_recent integer;
begin
  select kind into v_kind from channels where id = new.channel_id;
  if v_kind is distinct from 'chat' then
    raise exception 'Ziņas var rakstīt tikai čata kanālā';
  end if;

  if new.sticker_id is not null and not exists (
       select 1 from user_stickers where user_id = new.author_id and sticker_id = new.sticker_id) then
    raise exception 'Tev nav šīs uzlīmes';
  end if;

  if new.reply_to is not null and not exists (
       select 1 from messages where id = new.reply_to and channel_id = new.channel_id) then
    raise exception 'Atbildēt var tikai uz ziņu tajā pašā kanālā';
  end if;

  -- Laiku nosaka serveris, lai ierobežojumu nevar apiet ar vecu created_at.
  new.created_at := now();
  new.edited_at  := null;
  new.deleted_at := null;

  if not new.is_demo then
    perform 1 from profiles where id = new.author_id for update;
    select count(*) into v_recent
    from messages
    where author_id = new.author_id and not is_demo
      and created_at > now() - interval '10 seconds';
    if v_recent >= 10 then
      raise exception 'Pārāk ātri. Pagaidi 10 sekundes.';
    end if;
  end if;
  return new;
end $$;

create trigger messages_check_insert
before insert on messages
for each row execute function check_message_insert();

-- Labojot var mainīt tikai tekstu un deleted_at. edited_at liek serveris.
create or replace function guard_message_update() returns trigger
language plpgsql as $$
begin
  if new.channel_id <> old.channel_id or new.author_id <> old.author_id
     or new.sticker_id is distinct from old.sticker_id or new.created_at <> old.created_at
     or new.is_demo <> old.is_demo
     or (new.reply_to is distinct from old.reply_to and new.reply_to is not null) then
    raise exception 'Ziņai var mainīt tikai tekstu vai to dzēst';
  end if;
  if new.body is distinct from old.body then
    new.edited_at := now();
  end if;
  return new;
end $$;

create trigger messages_guard_update
before update on messages
for each row execute function guard_message_update();

-- ============================================================
-- 7. Vaibo+: is_plus visur, kur agrāk skatījās subscriptions
-- ============================================================
create or replace function register_for_event(p_event uuid, p_user uuid)
returns text
language plpgsql as $$
declare
  v_event     events%rowtype;
  v_taken     integer;
  v_is_plus   boolean;
  v_status    text;
begin
  select * into v_event from events where id = p_event for update;
  if not found then
    raise exception 'Pasākums nav atrasts';
  end if;

  if v_event.starts_at <= now() then
    raise exception 'Pasākums jau ir sācies';
  end if;

  v_is_plus := is_plus(p_user);

  if now() < v_event.opens_at - (case when v_is_plus then v_event.plus_early_hours else 0 end) * interval '1 hour' then
    raise exception 'Pieteikšanās vēl nav atvērta';
  end if;

  if exists (select 1 from registrations
             where event_id = p_event and user_id = p_user and status <> 'cancelled') then
    raise exception 'Tu jau esi pieteicies';
  end if;

  select count(*) into v_taken
  from registrations where event_id = p_event and status = 'confirmed';

  v_status := case when v_taken < v_event.seats then 'confirmed' else 'waitlist' end;

  insert into registrations (event_id, user_id, status)
  values (p_event, p_user, v_status)
  on conflict (event_id, user_id)
  do update set status = excluded.status, created_at = now();

  return v_status;
end $$;

create or replace function grant_tickets(p_raffle uuid, p_user uuid, p_base integer)
returns integer
language plpgsql as $$
declare
  v_mult integer := case when is_plus(p_user) then 2 else 1 end;
begin
  insert into raffle_entries (raffle_id, user_id, tickets)
  values (p_raffle, p_user, p_base * v_mult)
  on conflict (raffle_id, user_id) do update set tickets = raffle_entries.tickets + excluded.tickets;
  return p_base * v_mult;
end $$;

create or replace function redeem_prize(p_prize uuid, p_user uuid)
returns uuid
language plpgsql as $$
declare
  v_prize prizes%rowtype;
  v_xp    integer;
  v_order uuid;
begin
  select * into v_prize from prizes where id = p_prize for update;
  if not found or not v_prize.active then
    raise exception 'Balva nav pieejama';
  end if;
  if v_prize.stock <= 0 then
    raise exception 'Balva ir beigusies';
  end if;
  if v_prize.plus_only and not is_plus(p_user) then
    raise exception 'Šī balva ir tikai Vaibo+ biedriem';
  end if;

  select xp into v_xp from profiles where id = p_user for update;
  if v_xp is null or v_xp < v_prize.xp_cost then
    raise exception 'Nepietiek XP';
  end if;

  update prizes set stock = stock - 1 where id = p_prize;
  insert into prize_orders (prize_id, user_id, xp_spent)
  values (p_prize, p_user, v_prize.xp_cost) returning id into v_order;
  perform award_xp(p_user, 'prize', -v_prize.xp_cost);
  return v_order;
end $$;

-- Stripe webhook: maksājums, abonements un plus_until vienā transakcijā.
create or replace function record_payment(
  p_user uuid, p_stripe_payment text, p_amount integer,
  p_customer text, p_subscription text, p_period_end timestamptz
) returns void
language plpgsql as $$
begin
  insert into payments (user_id, stripe_id, amount_cents, status)
  values (p_user, p_stripe_payment, p_amount, 'paid')
  on conflict (stripe_id) do nothing;          -- dubults webhook neko nemaina

  insert into subscriptions (user_id, stripe_customer_id, stripe_subscription_id, status, current_period_end)
  values (p_user, p_customer, p_subscription, 'active', p_period_end)
  on conflict (user_id) do update
    set status = 'active',
        stripe_subscription_id = excluded.stripe_subscription_id,
        current_period_end = greatest(subscriptions.current_period_end, excluded.current_period_end),
        updated_at = now();

  update profiles
     set plus_until = greatest(coalesce(plus_until, p_period_end), p_period_end)
   where id = p_user;
end $$;

-- ============================================================
-- 8. XP un līmenis
-- ============================================================
create or replace function xp_total(p_user uuid) returns integer
language sql stable as $$
  select coalesce(sum(amount), 0)::integer from xp_events where user_id = p_user and amount > 0
$$;

create or replace function level_for(p_total integer) returns integer
language sql immutable as $$
  select floor(sqrt(greatest(coalesce(p_total, 0), 0) / 50.0))::integer + 1
$$;

-- Sērija 3/7/30 dod uzlīmes. Pārējais kā schema.sql.
create or replace function complete_quest(p_quest uuid, p_user uuid)
returns integer
language plpgsql as $$
declare
  v_q      daily_quests%rowtype;
  v_last   date;
  v_streak integer;
begin
  select * into v_q from daily_quests where id = p_quest;
  insert into quest_completions (quest_id, user_id) values (p_quest, p_user);

  select last_quest_date into v_last from profiles where id = p_user for update;
  update profiles
     set streak = case when v_last = v_q.quest_date - 1 then streak + 1
                       when v_last = v_q.quest_date then streak
                       else 1 end,
         last_quest_date = v_q.quest_date
   where id = p_user
  returning streak into v_streak;

  perform award_xp(p_user, 'quest', v_q.xp);

  if v_streak >= 3 then perform grant_sticker(p_user, 'kafija', 'serija'); end if;
  if v_streak >= 7 then perform grant_sticker(p_user, 'terminalis', 'serija'); end if;
  if v_streak >= 30 then perform grant_sticker(p_user, 'disketes', 'serija'); end if;
  return v_streak;
end $$;

-- ============================================================
-- 9. Dāvanu kodi
-- ============================================================
-- Novirze no DB_V2.md: līgumā bija check ((redeemed_by is null) = (redeemed_at is null)).
-- redeemed_by ir "on delete set null", tāpēc ar to profila dzēšana kristu.
-- Paņemšanas pazīme ir redeemed_at.
create table gift_codes (
  code               text primary key default upper(encode(gen_random_bytes(5), 'hex')),
  months             integer not null check (months in (1, 3, 12)),
  buyer_id           uuid references profiles(id) on delete set null,
  stripe_payment_id  text not null unique,
  redeemed_by        uuid references profiles(id) on delete set null,
  redeemed_at        timestamptz,
  created_at         timestamptz not null default now(),
  check (redeemed_by is null or redeemed_at is not null)
);

-- Maksājums un kods vienā transakcijā. Dubults webhook atgriež to pašu kodu.
create or replace function create_gift_code(p_buyer uuid, p_months integer, p_stripe_payment text, p_amount integer)
returns text
language plpgsql as $$
declare
  v_code text;
begin
  insert into payments (user_id, stripe_id, amount_cents, status)
  values (p_buyer, p_stripe_payment, p_amount, 'paid')
  on conflict (stripe_id) do nothing;

  insert into gift_codes (months, buyer_id, stripe_payment_id)
  values (p_months, p_buyer, p_stripe_payment)
  on conflict (stripe_payment_id) do nothing
  returning code into v_code;

  if v_code is null then
    select code into v_code from gift_codes where stripe_payment_id = p_stripe_payment;
  end if;
  return v_code;
end $$;

create or replace function redeem_gift(p_code text, p_user uuid)
returns timestamptz
language plpgsql as $$
declare
  v_gift  gift_codes%rowtype;
  v_until timestamptz;
begin
  select * into v_gift from gift_codes where code = upper(trim(p_code)) for update;
  if not found then
    raise exception 'Kods nav atrasts';
  end if;
  if v_gift.redeemed_at is not null then
    raise exception 'Šis kods jau ir paņemts';
  end if;

  update profiles
     set plus_until = greatest(coalesce(plus_until, now()), now()) + v_gift.months * interval '1 month'
   where id = p_user
  returning plus_until into v_until;
  if v_until is null then
    raise exception 'Profils nav atrasts';
  end if;

  update gift_codes set redeemed_by = p_user, redeemed_at = now() where code = v_gift.code;
  return v_until;
end $$;

-- ============================================================
-- 10. Projekti (ships)
-- ============================================================
alter table ships
  add column if not exists description text,
  add column if not exists is_demo     boolean not null default false;
alter table ships add constraint ships_description_check check (char_length(description) <= 500);

create or replace function review_ship(p_ship uuid, p_reviewer uuid, p_approve boolean)
returns void
language plpgsql as $$
declare
  v_ship ships%rowtype;
begin
  if not coalesce((select is_global_admin from profiles where id = p_reviewer), false) then
    raise exception 'Projektus izskata tikai globālais administrators';
  end if;

  select * into v_ship from ships where id = p_ship for update;
  if not found then
    raise exception 'Projekts nav atrasts';
  end if;
  if v_ship.status = 'approved' then
    raise exception 'Projekts jau ir apstiprināts';
  end if;

  update ships
     set status = case when p_approve then 'approved' else 'rejected' end,
         reviewed_by = p_reviewer
   where id = p_ship;

  if p_approve then
    perform award_xp(v_ship.user_id, 'ship', 50);
    perform grant_sticker(v_ship.user_id, 'ship-it', 'projekts');
  end if;
end $$;

-- ============================================================
-- 11. Ienākšana (onboarding)
-- ============================================================
create or replace function finish_onboarding(p_user uuid, p_interests text[])
returns uuid
language plpgsql as $$
declare
  v_interests text[];
begin
  -- Notīra, izmet dublikātus, saglabā secību, kādā lietotājs izvēlējās.
  v_interests := coalesce(array(
    select interest
    from (select lower(trim(i)) as interest, min(n) as first_pos
          from unnest(coalesce(p_interests, '{}')) with ordinality as t(i, n)
          where char_length(trim(i)) between 1 and 40
          group by 1) s
    order by first_pos
  ), '{}');

  update profiles
     set interests = v_interests,
         onboarded_at = coalesce(onboarded_at, now())
   where id = p_user;
  if not found then
    raise exception 'Profils nav atrasts';
  end if;

  perform grant_sticker(p_user, 'zibens', 'onboarding');
  return (select id from stickers where slug = 'zibens');
end $$;

-- ============================================================
-- 12. Automātiskās uzlīmes
-- ============================================================
create or replace function sticker_on_registration() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.status = 'confirmed' then
    perform grant_sticker(new.user_id, 'austinas', 'pasakums');
  end if;
  return null;
end $$;

create trigger registrations_sticker
after insert or update of status on registrations
for each row execute function sticker_on_registration();

create or replace function sticker_on_post() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform grant_sticker(new.author_id, 'figuriekavas', 'forums');
  return null;
end $$;

create trigger posts_sticker
after insert on posts
for each row execute function sticker_on_post();

create or replace function sticker_on_comment() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform grant_sticker(new.author_id, 'blakts', 'komentars');
  return null;
end $$;

create trigger comments_sticker
after insert on comments
for each row execute function sticker_on_comment();

-- ============================================================
-- 13. Rezerves kopijas un demo dati
-- ============================================================
create table backup_runs (
  id           bigint generated always as identity primary key,
  finished_at  timestamptz not null default now(),
  ok           boolean not null,
  size_bytes   bigint check (size_bytes >= 0),
  note         text
);

-- Dzēš is_demo rindas. auth.users demo lietotājus dzēš `npm run demo:reset`.
create or replace function delete_demo_data() returns jsonb
language plpgsql as $$
declare
  v_messages integer;
  v_comments integer;
  v_posts    integer;
  v_ships    integer;
  v_events   integer;
  v_clubs    integer;
  v_profiles integer;
begin
  delete from messages where is_demo; get diagnostics v_messages = row_count;
  delete from comments where is_demo; get diagnostics v_comments = row_count;
  delete from posts    where is_demo; get diagnostics v_posts    = row_count;
  delete from ships    where is_demo; get diagnostics v_ships    = row_count;
  delete from events   where is_demo; get diagnostics v_events   = row_count;
  delete from clubs    where is_demo; get diagnostics v_clubs    = row_count;
  delete from profiles where is_demo; get diagnostics v_profiles = row_count;

  return jsonb_build_object(
    'messages', v_messages, 'comments', v_comments, 'posts', v_posts,
    'ships', v_ships, 'events', v_events, 'clubs', v_clubs, 'profiles', v_profiles);
end $$;

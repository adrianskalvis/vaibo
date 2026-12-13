-- Vaibo: PostgreSQL shēma (Supabase)
-- Versija 0.1 · 2026-12-07
-- Secība Supabase: schema.sql -> rls.sql -> seed.sql.
-- test.sql ir tikai lokālam PostgreSQL (schema.sql + seed.sql, bez rls.sql).

create extension if not exists pgcrypto;

-- ============================================================
-- 1. Lietotāji
-- ============================================================
create table profiles (
  id               uuid primary key,            -- Supabase: = auth.users.id (FK pievieno rls.sql)
  discord_id       text unique,
  username         text not null unique check (char_length(username) between 2 and 32),
  avatar_url       text,
  is_minor         boolean not null default true,  -- glabā tikai pazīmi, ne dzimšanas datumu
  is_global_admin  boolean not null default false,
  xp               integer not null default 0 check (xp >= 0),
  streak           integer not null default 0 check (streak >= 0),
  last_quest_date  date,
  theme            text not null default 'dark' check (theme in ('dark','light')),
  created_at       timestamptz not null default now()
);

-- ============================================================
-- 2. Klubi un biedri
-- ============================================================
create table clubs (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9-]{2,40}$'),
  name             text not null,
  description      text,
  discord_role_id  text unique,
  is_main          boolean not null default false,
  created_by       uuid references profiles(id) on delete set null,
  created_at       timestamptz not null default now()
);
-- tikai viens galvenais klubs
create unique index one_main_club on clubs ((true)) where is_main;

create table club_members (
  club_id    uuid not null references clubs(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  role       text not null default 'member' check (role in ('member','admin')),
  joined_at  timestamptz not null default now(),
  primary key (club_id, user_id)
);

-- Prasība "Vairāki administratori":
-- parastā klubā max 5 admini; galvenajā klubā admini drīkst būt tikai globālie admini.
create or replace function check_club_admins() returns trigger
language plpgsql as $$
declare
  v_is_main boolean;
  v_count   integer;
begin
  if new.role <> 'admin' then
    return new;
  end if;

  select is_main into v_is_main from clubs where id = new.club_id for update;

  if v_is_main then
    if not exists (select 1 from profiles where id = new.user_id and is_global_admin) then
      raise exception 'Galvenajā klubā admins var būt tikai globālais admins';
    end if;
    return new;
  end if;

  select count(*) into v_count
  from club_members
  where club_id = new.club_id and role = 'admin' and user_id <> new.user_id;

  if v_count >= 5 then
    raise exception 'Klubā jau ir 5 admini';
  end if;
  return new;
end $$;

create trigger max_5_admins
before insert or update of role on club_members
for each row execute function check_club_admins();

-- Jauns lietotājs automātiski tiek pievienots galvenajam klubam
create or replace function join_main_club() returns trigger
language plpgsql as $$
begin
  insert into club_members (club_id, user_id)
  select id, new.id from clubs where is_main
  on conflict do nothing;
  return new;
end $$;

create trigger auto_join_main
after insert on profiles
for each row execute function join_main_club();

-- ============================================================
-- 3. Pasākumi un pieteikumi (vietu ierobežojums)
-- ============================================================
create table events (
  id               uuid primary key default gen_random_uuid(),
  club_id          uuid not null references clubs(id) on delete cascade,
  title            text not null,
  description      text,
  location         text,
  starts_at        timestamptz not null,
  seats            integer not null check (seats > 0),
  opens_at         timestamptz not null default now(),   -- kad atveras pieteikšanās visiem
  plus_early_hours integer not null default 24 check (plus_early_hours between 0 and 168),
  created_by       uuid references profiles(id) on delete set null,
  created_at       timestamptz not null default now(),
  check (opens_at <= starts_at)
);

create table registrations (
  id          uuid primary key default gen_random_uuid(),
  event_id    uuid not null references events(id) on delete cascade,
  user_id     uuid not null references profiles(id) on delete cascade,
  status      text not null check (status in ('confirmed','waitlist','cancelled')),
  created_at  timestamptz not null default now(),
  unique (event_id, user_id)
);
create index registrations_event_status on registrations (event_id, status, created_at);

-- Pieteikšanās: viena transakcija, pasākuma rinda tiek bloķēta,
-- tāpēc pēdējo vietu dabū tikai viens cilvēks.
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

  v_is_plus := exists (
    select 1 from subscriptions
    where user_id = p_user and status in ('active','trialing')
  );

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

-- Atteikšanās: atbrīvotā vieta pāriet pirmajam no gaidītāju saraksta.
create or replace function cancel_registration(p_event uuid, p_user uuid)
returns void
language plpgsql as $$
declare
  v_next uuid;
begin
  perform 1 from events where id = p_event for update;

  update registrations set status = 'cancelled'
  where event_id = p_event and user_id = p_user and status <> 'cancelled';

  select id into v_next from registrations
  where event_id = p_event and status = 'waitlist'
  order by created_at limit 1;

  if v_next is not null and
     (select count(*) from registrations where event_id = p_event and status = 'confirmed')
       < (select seats from events where id = p_event) then
    update registrations set status = 'confirmed' where id = v_next;
  end if;
end $$;

create view event_seats as
select e.id as event_id, e.title, e.seats,
       count(r.id) filter (where r.status = 'confirmed') as taken,
       e.seats - count(r.id) filter (where r.status = 'confirmed') as free,
       count(r.id) filter (where r.status = 'waitlist') as waitlist
from events e
left join registrations r on r.event_id = e.id
group by e.id;

-- ============================================================
-- 4. Vaibo+ abonements un maksājumi (Stripe)
-- ============================================================
create table subscriptions (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null unique references profiles(id) on delete cascade,
  stripe_customer_id      text not null,
  stripe_subscription_id  text not null unique,
  status                  text not null check (status in ('active','trialing','past_due','canceled')),
  current_period_end      timestamptz not null,
  updated_at              timestamptz not null default now()
);

create table payments (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references profiles(id) on delete restrict,
  stripe_id     text not null unique,             -- viens Stripe maksājums tiek ierakstīts tikai vienreiz
  amount_cents  integer not null check (amount_cents > 0),
  currency      text not null default 'eur' check (currency ~ '^[a-z]{3}$'),
  status        text not null check (status in ('paid','refunded')),
  paid_at       timestamptz not null default now()
);

-- Maksājumus nedrīkst dzēst, un mainīt drīkst tikai statusu paid -> refunded.
create or replace function protect_payments() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Maksājumus nedrīkst dzēst';
  end if;
  if new.stripe_id <> old.stripe_id or new.amount_cents <> old.amount_cents
     or new.user_id <> old.user_id or new.paid_at <> old.paid_at
     or not (old.status = 'paid' and new.status in ('paid','refunded')) then
    raise exception 'Maksājumu drīkst mainīt tikai uz atmaksātu';
  end if;
  return new;
end $$;

create trigger payments_append_only
before update or delete on payments
for each row execute function protect_payments();

-- Stripe webhook izsauc šo funkciju: maksājums un abonements vienā transakcijā.
create or replace function record_payment(
  p_user uuid, p_stripe_payment text, p_amount integer,
  p_customer text, p_subscription text, p_period_end timestamptz
) returns void
language plpgsql set search_path = public, pg_temp as $$
declare
  v_period_end timestamptz;
begin
  insert into payments (user_id, stripe_id, amount_cents, status)
  values (p_user, p_stripe_payment, p_amount, 'paid')
  on conflict (stripe_id) do nothing;
  if not found then
    return;                                     -- v37: dubults webhook neko nemaina
  end if;

  -- v37: vecs rēķins (agrāks periods) ieraksta maksājumu, bet abonementu neatgriež.
  select s.current_period_end into v_period_end
    from subscriptions s where s.user_id = p_user
     for update;
  if v_period_end is not null and p_period_end < v_period_end then
    return;
  end if;

  insert into subscriptions (user_id, stripe_customer_id, stripe_subscription_id, status, current_period_end)
  values (p_user,
          coalesce(p_customer, (select s.stripe_customer_id from subscriptions s where s.user_id = p_user)),  -- v35
          p_subscription, 'active', p_period_end)
  on conflict (user_id) do update
    set status = 'active',
        stripe_customer_id = coalesce(excluded.stripe_customer_id, subscriptions.stripe_customer_id),  -- v35
        stripe_subscription_id = excluded.stripe_subscription_id,
        current_period_end = greatest(subscriptions.current_period_end, excluded.current_period_end),
        updated_at = now();
end $$;

-- ============================================================
-- 5. XP, daily uzdevumi un "ship" projekti
-- ============================================================
create table xp_events (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references profiles(id) on delete cascade,
  source      text not null check (source in ('quest','post','event','ship','admin','prize')),
  amount      integer not null check (amount between -100000 and 100000 and amount <> 0),
  created_at  timestamptz not null default now()
);

create or replace function award_xp(p_user uuid, p_source text, p_amount integer)
returns void
language plpgsql as $$
begin
  insert into xp_events (user_id, source, amount) values (p_user, p_source, p_amount);
  update profiles set xp = greatest(0, xp + p_amount) where id = p_user;
end $$;

create table daily_quests (
  id          uuid primary key default gen_random_uuid(),
  quest_date  date not null unique,
  title       text not null,
  tip         text not null,               -- dienas padoms
  answer_hash text,                        -- sha256 no pareizās atbildes
  xp          integer not null default 20 check (xp between 1 and 200)
);

create table quest_completions (
  quest_id      uuid not null references daily_quests(id) on delete cascade,
  user_id       uuid not null references profiles(id) on delete cascade,
  completed_at  timestamptz not null default now(),
  primary key (quest_id, user_id)
);

-- Uzdevums + XP + streak vienā transakcijā
create or replace function complete_quest(p_quest uuid, p_user uuid)
returns integer
language plpgsql as $$
declare
  v_q     daily_quests%rowtype;
  v_last  date;
begin
  select * into v_q from daily_quests where id = p_quest;
  insert into quest_completions (quest_id, user_id) values (p_quest, p_user);

  select last_quest_date into v_last from profiles where id = p_user for update;
  update profiles
     set streak = case when v_last = v_q.quest_date - 1 then streak + 1
                       when v_last = v_q.quest_date then streak
                       else 1 end,
         last_quest_date = v_q.quest_date
   where id = p_user;

  perform award_xp(p_user, 'quest', v_q.xp);
  return (select streak from profiles where id = p_user);
end $$;

create table ships (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references profiles(id) on delete cascade,
  club_id      uuid references clubs(id) on delete set null,
  title        text not null,
  repo_url     text not null check (repo_url ~ '^https://github\.com/'),
  demo_url     text,
  status       text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by  uuid references profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);

-- ============================================================
-- 6. Forums (Reddit vietā)
-- ============================================================
create table posts (
  id          uuid primary key default gen_random_uuid(),
  club_id     uuid not null references clubs(id) on delete cascade,
  author_id   uuid not null references profiles(id) on delete cascade,
  title       text not null check (char_length(title) between 3 and 140),
  body        text not null,
  tags        text[] not null default '{}',
  gif_url     text,                         -- tikai Vaibo+ (pārbauda API)
  score       integer not null default 0,
  created_at  timestamptz not null default now()
);
create index posts_club_created on posts (club_id, created_at desc);

create table comments (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references posts(id) on delete cascade,
  parent_id   uuid references comments(id) on delete cascade,
  author_id   uuid not null references profiles(id) on delete cascade,
  body        text not null,
  created_at  timestamptz not null default now()
);

create table votes (
  post_id  uuid not null references posts(id) on delete cascade,
  user_id  uuid not null references profiles(id) on delete cascade,
  value    smallint not null check (value in (-1, 1)),
  primary key (post_id, user_id)
);

create or replace function update_post_score() returns trigger
language plpgsql as $$
begin
  update posts set score = (select coalesce(sum(value),0) from votes where post_id = coalesce(new.post_id, old.post_id))
  where id = coalesce(new.post_id, old.post_id);
  return null;
end $$;

create trigger votes_score
after insert or update or delete on votes
for each row execute function update_post_score();

-- ============================================================
-- 7. Izlozes
-- ============================================================
create table raffles (
  id         uuid primary key default gen_random_uuid(),
  title      text not null,
  prize      text not null,                 -- piem. "1 mēnesis Vaibo+" vai vieta pasākumā
  draw_at    timestamptz not null,
  seed       text not null default md5(random()::text || clock_timestamp()::text),
  winner_id  uuid references profiles(id) on delete set null,
  drawn_at   timestamptz
);

create table raffle_entries (
  raffle_id  uuid not null references raffles(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  tickets    integer not null check (tickets > 0),
  primary key (raffle_id, user_id)
);

-- Biļetes par aktivitāti; Vaibo+ abonentiem 2x
create or replace function grant_tickets(p_raffle uuid, p_user uuid, p_base integer)
returns integer
language plpgsql as $$
declare
  v_mult integer := case when exists (
    select 1 from subscriptions where user_id = p_user and status in ('active','trialing')
  ) then 2 else 1 end;
begin
  insert into raffle_entries (raffle_id, user_id, tickets)
  values (p_raffle, p_user, p_base * v_mult)
  on conflict (raffle_id, user_id) do update set tickets = raffle_entries.tickets + excluded.tickets;
  return p_base * v_mult;
end $$;

-- Pārbaudāma izloze: katra biļete saņem md5(seed:user:n), uzvar mazākā vērtība.
create or replace function draw_raffle(p_raffle uuid)
returns uuid
language plpgsql as $$
declare
  v_r      raffles%rowtype;
  v_winner uuid;
begin
  select * into v_r from raffles where id = p_raffle for update;
  if v_r.drawn_at is not null then
    return v_r.winner_id;
  end if;

  select e.user_id into v_winner
  from raffle_entries e, generate_series(1, e.tickets) n
  where e.raffle_id = p_raffle
  order by md5(v_r.seed || ':' || e.user_id || ':' || n)
  limit 1;

  update raffles set winner_id = v_winner, drawn_at = now() where id = p_raffle;
  return v_winner;
end $$;

-- ============================================================
-- 8. Moderācija un audits
-- ============================================================
create table reports (
  id           uuid primary key default gen_random_uuid(),
  reporter_id  uuid not null references profiles(id) on delete cascade,
  -- Pašreizējais saraksts (v3 message, v22 assignment, v22b submission, v30 club_tag). Migrācijas to pārraksta ar to pašu vārdu.
  target_type  text not null check (target_type in ('post','comment','profile','ship','message','assignment','submission','club_tag')),
  target_id    uuid not null,
  reason       text not null,
  status       text not null default 'open' check (status in ('open','resolved','dismissed')),
  handled_by   uuid references profiles(id) on delete set null,
  created_at   timestamptz not null default now()
);

create table audit_log (
  id          bigint generated always as identity primary key,
  actor_id    uuid references profiles(id) on delete set null,
  action      text not null,
  details     jsonb not null default '{}',
  created_at  timestamptz not null default now()
);

-- ============================================================
-- 9. Balvu plaukts (XP maina pret balvām)
-- profiles.xp ir tērējamais atlikums; līmeni rēķina no xp_events pozitīvo summu.
-- ============================================================
create table prizes (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  description  text,
  image_url    text,
  xp_cost      integer not null check (xp_cost > 0),
  stock        integer not null default 0 check (stock >= 0),
  plus_only    boolean not null default false,
  active       boolean not null default true
);

create table prize_orders (
  id          uuid primary key default gen_random_uuid(),
  prize_id    uuid not null references prizes(id) on delete restrict,
  user_id     uuid not null references profiles(id) on delete cascade,
  xp_spent    integer not null check (xp_spent > 0),
  status      text not null default 'ordered' check (status in ('ordered','sent','cancelled')),
  created_at  timestamptz not null default now()
);

-- Balvas saņemšana: noliktava, XP atlikums un pasūtījums vienā transakcijā.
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
  if v_prize.plus_only and not exists (
       select 1 from subscriptions where user_id = p_user and status in ('active','trialing')) then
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

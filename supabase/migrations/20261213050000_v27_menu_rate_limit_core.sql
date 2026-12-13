-- v27: minūtes limits saglabāšanai un piespraušanai (drosiba.md, Nakts 3 cikls 4, "Atstāts").
-- Darbojas gan Supabase, gan tīrā PostgreSQL 16. Tiesības: 20261213050100_v27_menu_rate_limit_rls.sql.
--   1. menu_action_log: rinda par katru veiksmīgu saglabāšanu vai piespraušanu. Dzēšot saglabāto vai atspraužot,
--      žurnāla rinda paliek, tāpēc cikls ievieto un dzēš limitu neapiet.
--   2. Saglabāt: 30 minūtē vienam lietotājam. Piespraust: 60 minūtē vienam lietotājam.
--      Piespraušanas limits ir virs kanāla kopskaita 50, lai administrators var piepildīt kanālu vienā reizē
--      (tests 174). Limits aptur piesprauž un atsprauž ciklu, kas sūta Realtime notikumus.
--   3. Piespraušana bez JWT (serviss, demo skripts) limitā neskaitās, jo pinned_by ir tukšs.

-- ============================================================
-- 1. Žurnāls (tikai servera pusē: bez tiesībām pārlūkam, RLS bez politikām)
-- ============================================================
create table if not exists menu_action_log (
  user_id uuid not null references profiles(id) on delete cascade,
  kind    text not null check (kind in ('save', 'pin')),
  at      timestamptz not null default now()
);
create index if not exists menu_action_log_user_kind_at on menu_action_log (user_id, kind, at);
alter table menu_action_log enable row level security;
revoke all on menu_action_log from public;

-- Ieraksta darbību un pārbauda limitu. Izsaucējs jau tur lietotāja profila slēdzeni.
-- Kļūda atceļ visu ievietošanu kopā ar žurnāla rindu, tāpēc atteiktie mēģinājumi neskaitās.
create or replace function vaibo_menu_rate_check(p_user uuid, p_kind text, p_limit integer) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_rate_window constant interval := interval '1 minute';
  c_log_keep    constant interval := interval '10 minutes';
  v_recent integer;
begin
  insert into menu_action_log (user_id, kind) values (p_user, p_kind);
  delete from menu_action_log where user_id = p_user and at < now() - c_log_keep;
  select count(*) into v_recent
  from menu_action_log
  where user_id = p_user and kind = p_kind and at > now() - c_rate_window;
  if v_recent > p_limit then
    raise exception 'Pārāk ātri. Pagaidi minūti.' using errcode = 'P0001';
  end if;
end $$;

-- ============================================================
-- 2. Saglabāšana: kopskaits 500 (v25) un 30 minūtē
-- ============================================================
create or replace function check_saved_item() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_max_total      constant integer := 500;
  c_max_per_minute constant integer := 30;
  v_count integer;
begin
  perform 1 from profiles where id = new.user_id for update;
  select count(*) into v_count from saved_items where user_id = new.user_id;
  if v_count >= c_max_total then
    raise exception 'Saglabāt var līdz 500 ierakstiem. Vispirms izdzēs kādu no saraksta.';
  end if;
  perform vaibo_menu_rate_check(new.user_id, 'save', c_max_per_minute);
  new.created_at := now();
  return new;
end $$;

-- ============================================================
-- 3. Piespraušana: kanālā 50 (v25b) un 60 minūtē vienam lietotājam
-- ============================================================
create or replace function check_channel_pin() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_max_per_channel constant integer := 50;
  c_max_per_minute  constant integer := 60;
  v_count integer;
  v_uid   uuid := vaibo_jwt_sub();
begin
  if not exists (select 1 from messages
                 where id = new.message_id and channel_id = new.channel_id and deleted_at is null) then
    raise exception 'Piespraust var tikai šī kanāla ziņu';
  end if;
  perform 1 from channels where id = new.channel_id for update;
  select count(*) into v_count from channel_pins where channel_id = new.channel_id;
  if v_count >= c_max_per_channel then
    raise exception 'Kanālā jau ir 50 piespraustas ziņas. Vispirms atsprauž kādu.';
  end if;
  if v_uid is not null then
    perform 1 from profiles where id = v_uid for no key update;
    perform vaibo_menu_rate_check(v_uid, 'pin', c_max_per_minute);
  end if;
  new.pinned_by := v_uid;
  new.pinned_at := now();
  return new;
end $$;

revoke execute on function vaibo_menu_rate_check(uuid, text, integer) from public;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke all on menu_action_log from anon, authenticated';
    execute 'revoke execute on function vaibo_menu_rate_check(uuid, text, integer) from anon, authenticated';
  end if;
end $$;

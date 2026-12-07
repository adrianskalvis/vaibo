# Datubāze v2: līgums starp migrācijām un lietotni

Šis fails nosaka precīzus nosaukumus. Lietotnes kods un migrācijas lieto tieši tos. `schema.sql`, `rls.sql`, `seed.sql` netiek mainīti.

## Faili
- `supabase/migrations/20261207100000_v2_core.sql`: tabulas, kolonnas, trigeri, iekšējās funkcijas. Nelieto `auth.*`, lomas `anon`/`authenticated` un publikācijas. Darbojas arī lokālajā Postgres.
- `supabase/migrations/20261207100100_v2_rls.sql`: RLS politikas, `rpc_*` ietinēji ar `auth.uid()`, skati viesim, granti, Realtime publikācija, jaunais `handle_new_user`. Tikai Supabase.
- `supabase/migrations/20261207100200_v2_stickers.sql`: 12 sākuma uzlīmes (`insert ... on conflict (slug) do nothing`). Darbojas abās vidēs.
- `scripts/db-apply.ts` (`npm run db:apply`): mākonī palaiž `schema.sql`, `rls.sql`, `seed.sql`, tad `migrations/*.sql` alfabētiski. Izpildītos pieraksta `public.schema_migrations`.
- `scripts/db-test.sh` (`npm run db:test`): lokāli pārveido bāzi `vaibo_test` (ports 54329): `schema.sql`, visi `migrations/*_core.sql` un `*_stickers.sql`, `seed.sql`, `test.sql`.

## Core
### clubs
- `visibility text not null default 'public' check (visibility in ('public','private'))`
- `invite_code text not null unique default encode(gen_random_bytes(6),'hex')`
- `color text not null default 'debess' check (color in ('zale','kirsis','saule','debess','plume'))`
- `interests text[] not null default '{}'`
- `is_demo boolean not null default false`

### club_join_requests
`(club_id uuid fk clubs cascade, user_id uuid fk profiles cascade, status text default 'pending' check in ('pending','approved','rejected'), handled_by uuid fk profiles set null, created_at timestamptz default now(), primary key (club_id, user_id))`

### channels
`(id uuid pk, club_id uuid fk clubs cascade, kind text check in ('chat','forum'), slug text check '^[a-z0-9-]{2,30}$', name text, position int default 0, created_at, unique (club_id, slug))`
- Trigeris `after insert on clubs`: izveido `('chat','cats','čats',0)` un `('forum','forums','forums',1)`. Esošajām grupām aizpilda.
- `posts.channel_id uuid references channels on delete cascade`. Trigeris `before insert on posts`: ja `channel_id` tukšs, ieliek grupas foruma kanālu. Ja kanāls nav `forum` vai nav no tās pašas grupas, kļūda. Esošos aizpilda, tad `not null`.

### messages, message_reactions
- `messages (id uuid pk, channel_id uuid fk channels cascade, author_id uuid fk profiles cascade, body text check (char_length(body) <= 2000), sticker_id uuid fk stickers, reply_to uuid fk messages set null, created_at, edited_at, deleted_at, is_demo bool default false, check (coalesce(char_length(trim(body)),0) > 0 or sticker_id is not null))`. Indekss `(channel_id, created_at desc)`.
- Trigeris `before insert`: kanālam jābūt `chat`. Ne vairāk kā 10 ziņas 10 sekundēs vienam autoram (`is_demo` izlaiž). Kļūda: `Pārāk ātri. Pagaidi 10 sekundes.`
- Ziņa ar `sticker_id`: autoram jābūt šai uzlīmei `user_stickers`.
- `message_reactions (message_id uuid fk messages cascade, user_id uuid, sticker_id uuid, created_at, primary key (message_id, user_id, sticker_id), foreign key (user_id, sticker_id) references user_stickers (user_id, sticker_id) on delete cascade)`.

### stickers
- `stickers (id uuid pk, slug text unique, name text, rarity text check in ('parasta','reta','holo'), animated bool default false, plus_only bool default false, image_path text not null)`. `image_path` ir `/stickers/<slug>.svg`.
- `user_stickers (user_id uuid fk profiles cascade, sticker_id uuid fk stickers cascade, source text not null, earned_at timestamptz default now(), primary key (user_id, sticker_id))`.
- `profile_stickers (id uuid pk, user_id uuid, sticker_id uuid, x real check 0..100, y real check 0..100, rotation real check -180..180 default 0, scale real check 0.5..2 default 1, z int default 0, unique (user_id, sticker_id), foreign key (user_id, sticker_id) references user_stickers on delete cascade)`. Uz vāka var likt tikai savu uzlīmi.
- `grant_sticker(p_user uuid, p_slug text, p_source text) returns boolean`: true, ja jauna. Plus_only uzlīmi dod tikai, ja `is_plus(p_user)` vai `p_source = 'admin'`.
- Uzlīmes slugi: `zibens, figuriekavas, kafija, ship-it, blakts, 404, terminalis, pikselu-sirds, rakete, kaktuss, disketes, austinas`. Retums: `ship-it, 404, kaktuss` reta. `pikselu-sirds, rakete` holo, animated, plus_only. Pārējās parastas.
- Kad dod: `zibens` pirmā ienākšana (onboarding), `ship-it` pirmais apstiprinātais projekts, `kafija` sērija 3, `terminalis` sērija 7, `disketes` sērija 30, `austinas` pirmā apstiprinātā vieta pasākumā, `figuriekavas` pirmā foruma tēma, `blakts` pirmais komentārs.

### profiles
- `plus_until timestamptz`, `interests text[] not null default '{}'`, `onboarded_at timestamptz`, `cover_bg text not null default 'nakts' check in ('nakts','zale','kirsis','saule','debess','plume','oglis')`, `bio text check (char_length(bio) <= 160)`, `is_demo bool default false`.
- `is_plus(p_user uuid) returns boolean stable`: `plus_until > now()`.
- `register_for_event`, `grant_tickets`, `redeem_prize` pārdefinēti ar `is_plus`. Neviena funkcija vairs neskatās `subscriptions` statusu.
- `record_payment` papildus: `plus_until = greatest(coalesce(plus_until, p_period_end), p_period_end)`.
- `xp_total(p_user) returns integer`: pozitīvo `xp_events` summa. `level_for(p_total integer) returns integer`: `floor(sqrt(p_total / 50.0))::int + 1`.

### gift_codes
- `(code text pk default upper(encode(gen_random_bytes(5),'hex')), months int check in (1,3,12), buyer_id uuid fk profiles set null, stripe_payment_id text unique not null, redeemed_by uuid fk profiles set null, redeemed_at timestamptz, created_at, check ((redeemed_by is null) = (redeemed_at is null)))`.
- `create_gift_code(p_buyer uuid, p_months int, p_stripe_payment text, p_amount int) returns text`: maksājums un kods vienā transakcijā. Dubults webhook atgriež to pašu kodu.
- `redeem_gift(p_code text, p_user uuid) returns timestamptz`: `for update`. Kļūdas `Kods nav atrasts`, `Šis kods jau ir paņemts`. Pagarina `plus_until = greatest(coalesce(plus_until, now()), now()) + months * interval '1 month'`.

### Pārējais
- `is_demo boolean not null default false`: profiles, clubs, events, posts, comments, messages, ships.
- `ships.description text check (char_length(description) <= 500)`.
- `review_ship(p_ship uuid, p_reviewer uuid, p_approve boolean)`: statuss, `reviewed_by`, apstiprinot `award_xp(...,'ship',50)` un `grant_sticker(user,'ship-it','projekts')`.
- `backup_runs (id bigint identity pk, finished_at timestamptz default now(), ok boolean not null, size_bytes bigint, note text)`.
- `delete_demo_data() returns jsonb`: dzēš `is_demo` rindas (messages, comments, posts, ships, events, clubs, profiles) un atgriež skaitus. `auth.users` demo lietotājus dzēš skripts `npm run demo:reset`.
- `finish_onboarding(p_user uuid, p_interests text[]) returns uuid`: saglabā intereses, `onboarded_at`, dod `zibens`, atgriež uzlīmes id.
- Uzlīmju piešķiršana: `complete_quest` pēc sērijas 3/7/30, `review_ship`, trigeri uz `registrations` (confirmed), `posts`, `comments`.

## RLS (tikai Supabase)
- `can_read_club(p_club uuid) returns boolean security definer`: grupa publiska vai `auth.uid()` ir biedrs vai `is_global_admin()`.
- `is_member(p_club uuid)`: `auth.uid()` ir biedrs.
- Lasīšana `to authenticated` ar `can_read_club`: clubs (publiskās un savas), club_members, channels, events, registrations, posts, comments, votes, messages, message_reactions.
- Rakstīšana tikai biedram: posts, comments, votes, messages, message_reactions. Ziņu labo un dzēš (`deleted_at`) tikai autors vai grupas administrators.
- `profiles`: `update` atļauts tikai kolonnām `username, avatar_url, theme, interests, cover_bg, bio`.
- `clubs`: `invite_code` nav lasāms ar `select`. To atgriež `rpc_club_invite(p_club)` tikai biedram.
- stickers, user_stickers, profile_stickers lasa visi `authenticated`. `profile_stickers` raksta tikai savus.
- gift_codes lasa pircējs, saņēmējs un globālais administrators.
- `rpc_*` (authenticated): `rpc_join_club(p_club) returns text` ('member' vai 'requested'), `rpc_join_by_invite(p_code) returns uuid` (club id), `rpc_leave_club(p_club)`, `rpc_handle_join_request(p_club, p_user, p_approve)`, `rpc_set_club_admin(p_club, p_user, p_admin boolean)`, `rpc_redeem_gift(p_code) returns timestamptz`, `rpc_finish_onboarding(p_interests text[]) returns uuid`, `rpc_review_ship(p_ship, p_approve)` (global admin), `rpc_delete_demo() returns jsonb` (global admin), `rpc_club_invite(p_club) returns text`.
- `rpc_gift_info(p_code) returns table (months int, redeemed boolean, buyer text)`: arī `anon`.
- Skati viesim (`anon` un `authenticated`, tikai droši lauki, tikai publiskās grupas):
  - `public_clubs (id, slug, name, description, color, visibility, interests, member_count, is_main)`: privātajām `description` un `interests` ir null.
  - `public_events (id, club_id, club_slug, club_name, club_color, title, description, location, starts_at, opens_at, seats, taken, free, waitlist)`.
  - `public_posts (id, club_id, club_slug, club_name, club_color, title, body, tags, score, author, reply_count, created_at)`.
  - `public_comments (id, post_id, parent_id, author, body, created_at)`.
  - `public_prizes (id, title, description, image_url, xp_cost, stock, plus_only)`.
  - `public_ships (id, title, description, repo_url, demo_url, author, club_slug, club_name, club_color, created_at)`: tikai approved.
  - `weekly_top (username, avatar_url, xp_week)`: 10 labākie par 7 dienām.
  - `public_raffles (id, title, prize, draw_at, drawn_at, seed, winner, entrants, tickets)`.
- Realtime publikācija `supabase_realtime`: messages, message_reactions.
- `handle_new_user`: vārds no `user_name`, `preferred_username`, `full_name`, `name`, e-pasta sākuma. Notīra līdz `[a-z0-9_.-]`, garums 2–32, ja aizņemts, pieliek `-xxxx`. `discord_id` tikai, ja `raw_app_meta_data->>'provider' = 'discord'`.

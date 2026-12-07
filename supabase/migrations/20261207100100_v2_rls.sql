-- Vaibo v2: drošība. TIKAI Supabase (auth.uid(), lomas anon/authenticated, Realtime).
-- Palaid pēc 20261207100000_v2_core.sql. Atkārtota palaišana ir droša.

-- ============================================================
-- 1. Palīgfunkcijas politikām
-- ============================================================
create or replace function is_member(p_club uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from club_members where club_id = p_club and user_id = auth.uid())
$$;

create or replace function can_read_club(p_club uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from clubs where id = p_club and visibility = 'public')
      or is_member(p_club)
      or is_global_admin()
$$;

create or replace function channel_club_id(p_channel uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select club_id from channels where id = p_channel
$$;

create or replace function club_is_public(p_club uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from clubs where id = p_club and visibility = 'public')
$$;

-- ============================================================
-- 2. RLS jaunajām tabulām
-- ============================================================
alter table club_join_requests enable row level security;
alter table channels           enable row level security;
alter table messages           enable row level security;
alter table message_reactions  enable row level security;
alter table stickers           enable row level security;
alter table user_stickers      enable row level security;
alter table profile_stickers   enable row level security;
alter table gift_codes         enable row level security;
alter table backup_runs        enable row level security;
alter table if exists schema_migrations enable row level security;

-- ============================================================
-- 3. Lasīšana ar can_read_club (aizstāj rls.sql "using (true)")
-- ============================================================
drop policy if exists read_clubs on clubs;
create policy read_clubs on clubs for select to authenticated using (can_read_club(id));

drop policy if exists read_members on club_members;
create policy read_members on club_members for select to authenticated using (can_read_club(club_id));

drop policy if exists read_events on events;
create policy read_events on events for select to authenticated using (can_read_club(club_id));

drop policy if exists read_regs on registrations;
create policy read_regs on registrations for select to authenticated
  using (can_read_club((select e.club_id from events e where e.id = event_id)));

drop policy if exists read_posts on posts;
create policy read_posts on posts for select to authenticated using (can_read_club(club_id));

drop policy if exists read_comments on comments;
create policy read_comments on comments for select to authenticated
  using (can_read_club((select p.club_id from posts p where p.id = post_id)));

drop policy if exists read_votes on votes;
create policy read_votes on votes for select to authenticated
  using (can_read_club((select p.club_id from posts p where p.id = post_id)));

drop policy if exists read_channels on channels;
create policy read_channels on channels for select to authenticated using (can_read_club(club_id));

drop policy if exists read_messages on messages;
create policy read_messages on messages for select to authenticated
  using (can_read_club(channel_club_id(channel_id)));

drop policy if exists read_reactions on message_reactions;
create policy read_reactions on message_reactions for select to authenticated
  using (can_read_club(channel_club_id((select m.channel_id from messages m where m.id = message_id))));

-- ============================================================
-- 4. Rakstīšana tikai biedram
-- ============================================================
drop policy if exists join_club on club_members;
create policy join_club on club_members for insert to authenticated
  with check (user_id = auth.uid() and role = 'member' and club_is_public(club_id));

drop policy if exists create_club on clubs;
create policy create_club on clubs for insert to authenticated
  with check (created_by = auth.uid() and not is_main and not is_demo);

drop policy if exists write_post on posts;
create policy write_post on posts for insert to authenticated
  with check (author_id = auth.uid() and not is_demo and is_member(club_id));

drop policy if exists write_comment on comments;
create policy write_comment on comments for insert to authenticated
  with check (author_id = auth.uid() and not is_demo
              and is_member((select p.club_id from posts p where p.id = post_id)));

drop policy if exists vote on votes;
create policy vote on votes for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and is_member((select p.club_id from posts p where p.id = post_id)));

drop policy if exists manage_channels on channels;
create policy manage_channels on channels for all to authenticated
  using (is_club_admin(club_id)) with check (is_club_admin(club_id));

drop policy if exists write_message on messages;
create policy write_message on messages for insert to authenticated
  with check (author_id = auth.uid() and not is_demo and is_member(channel_club_id(channel_id)));

-- Labo un dzēš (deleted_at) autors vai grupas administrators. Kolonnas ierobežo grants zemāk.
drop policy if exists edit_message on messages;
create policy edit_message on messages for update to authenticated
  using (author_id = auth.uid() or is_club_admin(channel_club_id(channel_id)))
  with check (author_id = auth.uid() or is_club_admin(channel_club_id(channel_id)));

drop policy if exists add_reaction on message_reactions;
create policy add_reaction on message_reactions for insert to authenticated
  with check (user_id = auth.uid()
              and is_member(channel_club_id((select m.channel_id from messages m where m.id = message_id))));

drop policy if exists remove_reaction on message_reactions;
create policy remove_reaction on message_reactions for delete to authenticated using (user_id = auth.uid());

drop policy if exists see_join_requests on club_join_requests;
create policy see_join_requests on club_join_requests for select to authenticated
  using (user_id = auth.uid() or is_club_admin(club_id));

-- ============================================================
-- 5. Uzlīmes, dāvanas, rezerves kopijas
-- ============================================================
drop policy if exists read_stickers on stickers;
create policy read_stickers on stickers for select to authenticated using (true);
drop policy if exists admin_stickers on stickers;
create policy admin_stickers on stickers for all to authenticated
  using (is_global_admin()) with check (is_global_admin());

drop policy if exists read_user_stickers on user_stickers;
create policy read_user_stickers on user_stickers for select to authenticated using (true);

drop policy if exists read_profile_stickers on profile_stickers;
create policy read_profile_stickers on profile_stickers for select to authenticated using (true);
drop policy if exists own_profile_stickers on profile_stickers;
create policy own_profile_stickers on profile_stickers for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists read_gift_codes on gift_codes;
create policy read_gift_codes on gift_codes for select to authenticated
  using (buyer_id = auth.uid() or redeemed_by = auth.uid() or is_global_admin());

drop policy if exists admin_backups on backup_runs;
create policy admin_backups on backup_runs for select to authenticated using (is_global_admin());

-- ============================================================
-- 6. Kolonnu tiesības
-- ============================================================
-- invite_code nav lasāms. To atgriež rpc_club_invite. Pārlūkam jāraksta kolonnas, nevis select=*.
revoke select on clubs from anon, authenticated;
grant select (id, slug, name, description, discord_role_id, is_main, created_by, created_at,
              visibility, color, interests, is_demo) on clubs to anon, authenticated;

-- Profilā pārlūks maina tikai šīs kolonnas.
revoke update on profiles from anon, authenticated;
grant update (username, avatar_url, theme, interests, cover_bg, bio) on profiles to authenticated;

-- Ziņā pārlūks maina tikai tekstu un deleted_at (edited_at liek trigeris).
revoke update on messages from anon, authenticated;
grant update (body, deleted_at) on messages to authenticated;

-- Viesis jaunās tabulas nelasa tieši, tikai caur skatiem.
revoke all on club_join_requests, channels, messages, message_reactions, stickers,
  user_stickers, profile_stickers, gift_codes, backup_runs from anon;
-- Šīs tabulas pārlūks tikai lasa. Raksta rpc_* vai serveris.
revoke insert, update, delete, truncate on club_join_requests, user_stickers, gift_codes, backup_runs
  from authenticated;

do $$
begin
  if to_regclass('public.schema_migrations') is not null then
    execute 'revoke all on public.schema_migrations from anon, authenticated';
  end if;
end $$;

-- event_seats (schema.sql) bija īpašnieka skats: rādīja privāto grupu pasākumus. Tagad ievēro RLS.
alter view event_seats set (security_invoker = true);
revoke all on event_seats from anon;

-- ============================================================
-- 7. rpc_* funkcijas pārlūkam: lietotājs vienmēr ir auth.uid()
-- ============================================================
create or replace function require_uid() returns uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Vispirms ienāc';
  end if;
  return auth.uid();
end $$;

create or replace function rpc_join_club(p_club uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_uid        uuid := require_uid();
  v_visibility text;
begin
  select visibility into v_visibility from clubs where id = p_club;
  if not found then
    raise exception 'Grupa nav atrasta';
  end if;
  if exists (select 1 from club_members where club_id = p_club and user_id = v_uid) then
    return 'member';
  end if;

  if v_visibility = 'public' then
    insert into club_members (club_id, user_id) values (p_club, v_uid) on conflict do nothing;
    return 'member';
  end if;

  -- Noraidītu pieteikumu atkārtoti neiesniedz. Apstiprinātu (pēc iziešanas) atver no jauna.
  insert into club_join_requests (club_id, user_id) values (p_club, v_uid)
  on conflict (club_id, user_id) do update
    set status = 'pending', handled_by = null, created_at = now()
    where club_join_requests.status = 'approved';
  return 'requested';
end $$;

create or replace function rpc_join_by_invite(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_uid  uuid := require_uid();
  v_club uuid;
begin
  select id into v_club from clubs where invite_code = lower(trim(p_code));
  if v_club is null then
    raise exception 'Ielūguma kods nav derīgs';
  end if;

  insert into club_members (club_id, user_id) values (v_club, v_uid) on conflict do nothing;
  update club_join_requests set status = 'approved', handled_by = null
   where club_id = v_club and user_id = v_uid and status = 'pending';
  return v_club;
end $$;

create or replace function rpc_leave_club(p_club uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := require_uid();
begin
  if (select is_main from clubs where id = p_club) then
    raise exception 'No galvenās grupas iziet nevar';
  end if;

  perform 1 from clubs where id = p_club for update;
  if exists (select 1 from club_members where club_id = p_club and user_id = v_uid and role = 'admin')
     and not exists (select 1 from club_members where club_id = p_club and user_id <> v_uid and role = 'admin')
     and exists (select 1 from club_members where club_id = p_club and user_id <> v_uid) then
    raise exception 'Vispirms iecel citu administratoru';
  end if;

  delete from club_members where club_id = p_club and user_id = v_uid;
  if not found then
    raise exception 'Tu neesi šīs grupas biedrs';
  end if;
end $$;

create or replace function rpc_handle_join_request(p_club uuid, p_user uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_uid    uuid := require_uid();
  v_status text;
begin
  if not is_club_admin(p_club) then
    raise exception 'Pieteikumus izskata tikai grupas administrators';
  end if;

  select status into v_status from club_join_requests
  where club_id = p_club and user_id = p_user for update;
  if not found then
    raise exception 'Pieteikums nav atrasts';
  end if;
  if v_status <> 'pending' then
    raise exception 'Pieteikums jau ir izskatīts';
  end if;

  update club_join_requests
     set status = case when p_approve then 'approved' else 'rejected' end, handled_by = v_uid
   where club_id = p_club and user_id = p_user;

  if p_approve then
    insert into club_members (club_id, user_id) values (p_club, p_user) on conflict do nothing;
  end if;
end $$;

create or replace function rpc_set_club_admin(p_club uuid, p_user uuid, p_admin boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform require_uid();
  if not is_club_admin(p_club) then
    raise exception 'Administratorus ieceļ tikai grupas administrators';
  end if;

  perform 1 from clubs where id = p_club for update;
  if not p_admin and not (select is_main from clubs where id = p_club)
     and not exists (select 1 from club_members
                     where club_id = p_club and role = 'admin' and user_id <> p_user) then
    raise exception 'Grupai jāpaliek vismaz vienam administratoram';
  end if;

  update club_members set role = case when p_admin then 'admin' else 'member' end
   where club_id = p_club and user_id = p_user;
  if not found then
    raise exception 'Lietotājs nav grupas biedrs';
  end if;
end $$;

create or replace function rpc_club_invite(p_club uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  perform require_uid();
  if not is_member(p_club) then
    raise exception 'Ielūguma kodu redz tikai grupas biedri';
  end if;
  return (select invite_code from clubs where id = p_club);
end $$;

create or replace function rpc_redeem_gift(p_code text) returns timestamptz
language sql security definer set search_path = public as $$
  select redeem_gift(p_code, require_uid())
$$;

create or replace function rpc_gift_info(p_code text)
returns table (months integer, redeemed boolean, buyer text)
language sql stable security definer set search_path = public as $$
  select g.months, g.redeemed_at is not null, p.username
  from gift_codes g
  left join profiles p on p.id = g.buyer_id
  where g.code = upper(trim(p_code))
$$;

create or replace function rpc_finish_onboarding(p_interests text[]) returns uuid
language sql security definer set search_path = public as $$
  select finish_onboarding(require_uid(), p_interests)
$$;

create or replace function rpc_review_ship(p_ship uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_global_admin() then
    raise exception 'Projektus izskata tikai globālais administrators';
  end if;
  perform review_ship(p_ship, require_uid(), p_approve);
end $$;

create or replace function rpc_delete_demo() returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if not is_global_admin() then
    raise exception 'Demo datus dzēš tikai globālais administrators';
  end if;
  return delete_demo_data();
end $$;

-- ============================================================
-- 8. Skati viesim: tikai publiskās grupas, tikai droši lauki.
-- Īpašnieka skati (bez security_invoker): RLS neattiecas, tāpēc filtrs ir pašā skatā.
-- ============================================================
-- public_clubs rāda arī privātās grupas (DB_V2.md: description un interests ir null),
-- lai tām var pieteikties ar club_join_requests.
create or replace view public_clubs as
select c.id, c.slug, c.name,
       case when c.visibility = 'public' then c.description end as description,
       c.color, c.visibility,
       case when c.visibility = 'public' then c.interests end as interests,
       (select count(*) from club_members m where m.club_id = c.id)::integer as member_count,
       c.is_main
from clubs c;

create or replace view public_events as
select e.id, e.club_id, c.slug as club_slug, c.name as club_name, c.color as club_color,
       e.title, e.description, e.location, e.starts_at, e.opens_at, e.seats,
       coalesce(r.taken, 0)::integer as taken,
       greatest(e.seats - coalesce(r.taken, 0), 0)::integer as free,
       coalesce(r.waitlist, 0)::integer as waitlist
from events e
join clubs c on c.id = e.club_id and c.visibility = 'public'
left join lateral (
  select count(*) filter (where status = 'confirmed') as taken,
         count(*) filter (where status = 'waitlist') as waitlist
  from registrations where event_id = e.id
) r on true;

create or replace view public_posts as
select p.id, p.club_id, c.slug as club_slug, c.name as club_name, c.color as club_color,
       p.title, p.body, p.tags, p.score, a.username as author,
       (select count(*) from comments cm where cm.post_id = p.id)::integer as reply_count,
       p.created_at
from posts p
join clubs c on c.id = p.club_id and c.visibility = 'public'
join profiles a on a.id = p.author_id;

create or replace view public_comments as
select cm.id, cm.post_id, cm.parent_id, a.username as author, cm.body, cm.created_at
from comments cm
join posts p on p.id = cm.post_id
join clubs c on c.id = p.club_id and c.visibility = 'public'
join profiles a on a.id = cm.author_id;

create or replace view public_prizes as
select id, title, description, image_url, xp_cost, stock, plus_only
from prizes
where active;

-- Projekti bez grupas vai no publiskas grupas.
create or replace view public_ships as
select s.id, s.title, s.description, s.repo_url, s.demo_url, a.username as author,
       c.slug as club_slug, c.name as club_name, c.color as club_color, s.created_at
from ships s
join profiles a on a.id = s.user_id
left join clubs c on c.id = s.club_id
where s.status = 'approved' and (s.club_id is null or c.visibility = 'public');

create or replace view weekly_top as
select p.username, p.avatar_url, sum(x.amount)::integer as xp_week
from xp_events x
join profiles p on p.id = x.user_id
where x.amount > 0 and x.created_at > now() - interval '7 days'
group by p.id, p.username, p.avatar_url
order by xp_week desc, p.username
limit 10;

-- seed rāda tikai pēc izlozes, lai iznākumu nevar aprēķināt iepriekš.
create or replace view public_raffles as
select r.id, r.title, r.prize, r.draw_at, r.drawn_at,
       case when r.drawn_at is not null then r.seed end as seed,
       w.username as winner,
       (select count(*) from raffle_entries e where e.raffle_id = r.id)::integer as entrants,
       (select coalesce(sum(e.tickets), 0) from raffle_entries e where e.raffle_id = r.id)::integer as tickets
from raffles r
left join profiles w on w.id = r.winner_id;

-- Vienkārši skati ir atjaunināmi: bez šī revoke anon varētu rakstīt caur tiem ar īpašnieka tiesībām.
revoke all on public_clubs, public_events, public_posts, public_comments, public_prizes,
  public_ships, weekly_top, public_raffles from public, anon, authenticated;
grant select on public_clubs, public_events, public_posts, public_comments, public_prizes,
  public_ships, weekly_top, public_raffles to anon, authenticated;

-- ============================================================
-- 9. Funkciju tiesības
-- ============================================================
revoke execute on function
  is_plus(uuid), xp_total(uuid), level_for(integer), grant_sticker(uuid, text, text),
  create_gift_code(uuid, integer, text, integer), redeem_gift(text, uuid),
  review_ship(uuid, uuid, boolean), delete_demo_data(), finish_onboarding(uuid, text[]),
  register_for_event(uuid, uuid), cancel_registration(uuid, uuid),
  record_payment(uuid, text, integer, text, text, timestamptz), award_xp(uuid, text, integer),
  complete_quest(uuid, uuid), grant_tickets(uuid, uuid, integer), draw_raffle(uuid),
  redeem_prize(uuid, uuid), require_uid(),
  create_club_defaults(), set_post_channel(), check_message_insert(), guard_message_update(),
  sticker_on_registration(), sticker_on_post(), sticker_on_comment()
  from public, anon, authenticated;

grant execute on function
  is_plus(uuid), xp_total(uuid), level_for(integer), grant_sticker(uuid, text, text),
  create_gift_code(uuid, integer, text, integer), redeem_gift(text, uuid),
  review_ship(uuid, uuid, boolean), delete_demo_data(), finish_onboarding(uuid, text[]),
  record_payment(uuid, text, integer, text, text, timestamptz), award_xp(uuid, text, integer)
  to service_role;

-- Politiku palīgfunkcijas vajag pieslēgtam lietotājam, viesim ne.
revoke execute on function is_member(uuid), can_read_club(uuid), channel_club_id(uuid), club_is_public(uuid)
  from public, anon;
grant execute on function is_member(uuid), can_read_club(uuid), channel_club_id(uuid), club_is_public(uuid)
  to authenticated;

revoke execute on function
  rpc_join_club(uuid), rpc_join_by_invite(text), rpc_leave_club(uuid),
  rpc_handle_join_request(uuid, uuid, boolean), rpc_set_club_admin(uuid, uuid, boolean),
  rpc_club_invite(uuid), rpc_redeem_gift(text), rpc_gift_info(text),
  rpc_finish_onboarding(text[]), rpc_review_ship(uuid, boolean), rpc_delete_demo()
  from public, anon;
grant execute on function
  rpc_join_club(uuid), rpc_join_by_invite(text), rpc_leave_club(uuid),
  rpc_handle_join_request(uuid, uuid, boolean), rpc_set_club_admin(uuid, uuid, boolean),
  rpc_club_invite(uuid), rpc_redeem_gift(text), rpc_gift_info(text),
  rpc_finish_onboarding(text[]), rpc_review_ship(uuid, boolean), rpc_delete_demo()
  to authenticated;
grant execute on function rpc_gift_info(text) to anon;

-- ============================================================
-- 10. Realtime: čats
-- ============================================================
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
      execute 'alter publication supabase_realtime add table public.messages';
    end if;
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_reactions') then
      execute 'alter publication supabase_realtime add table public.message_reactions';
    end if;
  end if;
end $$;

-- ============================================================
-- 11. Jauns lietotājs no Discord, GitHub vai Google
-- ============================================================
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c_max_len    constant integer := 32;
  c_suffix_len constant integer := 5;      -- '-xxxx'
  c_max_tries  constant integer := 20;
  v_meta       jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_base       text;
  v_name       text;
  v_discord    text;
  v_tries      integer := 0;
  v_constraint text;
begin
  v_base := coalesce(
    nullif(trim(v_meta->>'user_name'), ''),
    nullif(trim(v_meta->>'preferred_username'), ''),
    nullif(trim(v_meta->>'full_name'), ''),
    nullif(trim(v_meta->>'name'), ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    '');
  v_base := lower(translate(v_base, 'āčēģīķļņšūžĀČĒĢĪĶĻŅŠŪŽ', 'acegiklnsuzacegiklnsuz'));
  v_base := regexp_replace(v_base, '\s+', '-', 'g');
  v_base := regexp_replace(v_base, '[^a-z0-9_.-]', '', 'g');
  if char_length(v_base) < 2 then
    v_base := 'vaibo-' || left(replace(new.id::text, '-', ''), 6);
  end if;
  v_name := left(v_base, c_max_len);

  if new.raw_app_meta_data->>'provider' = 'discord' then
    v_discord := coalesce(v_meta->>'provider_id', v_meta->>'sub');
  end if;

  loop
    if exists (select 1 from profiles where username = v_name) then
      v_name := left(v_base, c_max_len - c_suffix_len) || '-' || substr(md5(random()::text || clock_timestamp()::text), 1, 4);
    end if;
    begin
      insert into profiles (id, discord_id, username, avatar_url)
      values (new.id, v_discord, v_name, coalesce(v_meta->>'avatar_url', v_meta->>'picture'))
      on conflict (id) do nothing;
      return new;
    exception when unique_violation then
      get stacked diagnostics v_constraint = constraint_name;
      v_tries := v_tries + 1;
      if v_tries >= c_max_tries then
        raise;
      elsif v_constraint = 'profiles_discord_id_key' then
        v_discord := null;               -- šis Discord konts jau piesaistīts citam profilam
      elsif v_constraint <> 'profiles_username_key' then
        raise;
      end if;
    end;
  end loop;
end $$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

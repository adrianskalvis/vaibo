-- v10: emoji reakcijas čata ziņām, foruma tēmām un atbildēm (BACKLOG 3).
-- Darbojas gan Supabase, gan tīrā PostgreSQL 16: nelieto auth.*, lomas anon/authenticated un publikācijas
-- (izņemot pārbaudītu grant skatam, kā v6). Politikas un tiesības: 20261208010100_v10_emoji_reactions_rls.sql.

-- ============================================================
-- 1. Tabula
-- ============================================================
create table if not exists emoji_reactions (
  id          uuid primary key default gen_random_uuid(),
  message_id  uuid references messages(id) on delete cascade,
  post_id     uuid references posts(id) on delete cascade,
  comment_id  uuid references comments(id) on delete cascade,
  user_id     uuid not null references profiles(id) on delete cascade,
  emoji       text not null,
  created_at  timestamptz not null default now(),
  is_demo     boolean not null default false,
  -- Tieši viens mērķis: ziņa, tēma vai atbilde.
  constraint emoji_reactions_one_target check (num_nonnulls(message_id, post_id, comment_id) = 1),
  -- 1..64 baiti. ASCII atļauts tikai kā keycap sākums (1️⃣, #️⃣, *️⃣), tāpēc nav teksta, HTML un atstarpju.
  -- Aizliegti C1 vadības simboli un bidi/rindu atdalītāji, kas apgriež vai lauž blakus tekstu.
  constraint emoji_reactions_emoji_bytes check (octet_length(emoji) between 1 and 64),
  constraint emoji_reactions_emoji_chars check (
    emoji ~ '^[#*0-9]?[^\x01-\x7F]+$'
    and emoji !~ '[\u0080-\u009F‎‏  ‪-‮⁦-⁩]'
  )
);

create unique index if not exists emoji_reactions_message_uniq
  on emoji_reactions (message_id, user_id, emoji) where message_id is not null;
create unique index if not exists emoji_reactions_post_uniq
  on emoji_reactions (post_id, user_id, emoji) where post_id is not null;
create unique index if not exists emoji_reactions_comment_uniq
  on emoji_reactions (comment_id, user_id, emoji) where comment_id is not null;

-- Meklēšana pēc mērķa iet caur unikālajiem indeksiem (mērķis ir pirmā kolonna).
-- Ātruma limitam un profila kaskādei: pēc lietotāja un laika.
create index if not exists emoji_reactions_user_created on emoji_reactions (user_id, created_at desc);

-- ============================================================
-- 2. Ievietošanas trigeris
-- ============================================================
-- Laiks no servera, ziņa nav dzēsta, ne vairāk kā 20 dažādu emoji vienam mērķim,
-- ne vairāk kā 30 reakcijas minūtē vienam lietotājam (demo dati izņemti).
create or replace function check_emoji_reaction() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  c_max_distinct constant integer  := 20;
  c_rate_limit   constant integer  := 30;
  c_rate_window  constant interval := interval '60 seconds';
  v_deleted_at   timestamptz;
  v_distinct     integer;
  v_same         integer;
  v_recent       integer;
begin
  new.created_at := now();

  -- Mērķa rindas slēdzene: divas vienlaicīgas reakcijas neapiet 20 emoji limitu.
  -- no key update nebloķē jaunas atbildes un ziņas, kas atsaucas uz šo rindu (FK pārbaude).
  if new.message_id is not null then
    select deleted_at into v_deleted_at from messages where id = new.message_id for no key update;
    if v_deleted_at is not null then
      raise exception 'Dzēstai ziņai nevar pievienot reakciju';
    end if;
  elsif new.post_id is not null then
    perform 1 from posts where id = new.post_id for no key update;
  elsif new.comment_id is not null then
    perform 1 from comments where id = new.comment_id for no key update;
  end if;

  select count(distinct emoji), count(*) filter (where emoji = new.emoji)
    into v_distinct, v_same
  from emoji_reactions
  where message_id is not distinct from new.message_id
    and post_id    is not distinct from new.post_id
    and comment_id is not distinct from new.comment_id;
  if v_same = 0 and v_distinct >= c_max_distinct then
    raise exception 'Ne vairāk kā 20 dažādu reakciju';
  end if;

  if not new.is_demo then
    perform 1 from profiles where id = new.user_id for update;
    select count(*) into v_recent
    from emoji_reactions
    where user_id = new.user_id and not is_demo and created_at > now() - c_rate_window;
    if v_recent >= c_rate_limit then
      raise exception 'Pārāk ātri. Pagaidi minūti.';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists emoji_reactions_check_insert on emoji_reactions;
create trigger emoji_reactions_check_insert
before insert on emoji_reactions
for each row execute function check_emoji_reaction();

revoke execute on function check_emoji_reaction() from public;

-- ============================================================
-- 3. Mērķa grupa (politikām)
-- ============================================================
-- Ziņa: kanāla grupa (tas pats, ko channel_club_id). Tēma: posts.club_id. Atbilde: tās tēmas grupa.
-- channel_club_id ir rls failā, ko lokālais tests nepalaiž, tāpēc savienojums ir šeit.
create or replace function emoji_reaction_club(p_message uuid, p_post uuid, p_comment uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select case
    when p_message is not null then
      (select ch.club_id from messages m join channels ch on ch.id = m.channel_id where m.id = p_message)
    when p_post is not null then
      (select p.club_id from posts p where p.id = p_post)
    when p_comment is not null then
      (select p.club_id from comments cm join posts p on p.id = cm.post_id where cm.id = p_comment)
  end
$$;

revoke execute on function emoji_reaction_club(uuid, uuid, uuid) from public;

-- ============================================================
-- 4. Skats viesim: skaits pa emoji publisko grupu tēmām un atbildēm
-- ============================================================
-- Bez lietotāju ID un bez čata ziņām. Publiskā grupa tāpat kā public_posts.
-- Skats ir šeit (nevis rls failā), lai lokālais tests to pārbauda. Tiesības kā v6 public_channels.
create or replace view public_emoji_reactions as
select er.post_id, er.comment_id, er.emoji, count(*)::integer as n
from emoji_reactions er
left join comments cm on cm.id = er.comment_id
join posts p on p.id = coalesce(er.post_id, cm.post_id)
join clubs c on c.id = p.club_id and c.visibility = 'public'
where er.message_id is null
group by er.post_id, er.comment_id, er.emoji;

do $$
begin
  revoke all on public_emoji_reactions from public;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public_emoji_reactions from anon, authenticated;
    grant select on public_emoji_reactions to anon, authenticated;
  end if;
end $$;

-- ============================================================
-- 5. Demo datu dzēšana: arī demo emoji reakcijas
-- ============================================================
-- Iepriekšējā definīcija: 20261207100000_v2_core.sql. Jauns: emoji_reactions rinda un skaits.
create or replace function delete_demo_data() returns jsonb
language plpgsql as $$
declare
  v_emoji    integer;
  v_messages integer;
  v_comments integer;
  v_posts    integer;
  v_ships    integer;
  v_events   integer;
  v_clubs    integer;
  v_profiles integer;
begin
  delete from emoji_reactions where is_demo; get diagnostics v_emoji = row_count;
  delete from messages where is_demo; get diagnostics v_messages = row_count;
  delete from comments where is_demo; get diagnostics v_comments = row_count;
  delete from posts    where is_demo; get diagnostics v_posts    = row_count;
  delete from ships    where is_demo; get diagnostics v_ships    = row_count;
  delete from events   where is_demo; get diagnostics v_events   = row_count;
  delete from clubs    where is_demo; get diagnostics v_clubs    = row_count;
  delete from profiles where is_demo; get diagnostics v_profiles = row_count;

  return jsonb_build_object(
    'emoji_reactions', v_emoji,
    'messages', v_messages, 'comments', v_comments, 'posts', v_posts,
    'ships', v_ships, 'events', v_events, 'clubs', v_clubs, 'profiles', v_profiles);
end $$;

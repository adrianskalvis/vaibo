-- v18: mīkstā dzēšana tēmām un atbildēm, ziņojumu izskatīšana (cikls 21, drosiba.md cikls 18 "Zems, atstāts").
-- Darbojas gan Supabase, gan tīrā PostgreSQL 16. Politikas, rpc_* un tiesības: 20261208090100_v18_soft_delete_rls.sql.
--   1. posts un comments: deleted_at, deleted_by. Rinda paliek, lai ziņojumu var izskatīt un fails nepazūd.
--   2. Izdzēstu nevar atjaunot, izdzēstu tēmu nevar labot (trigeris, kā guard_message_update v14).
--   3. Izdzēstai tēmai nevar pievienot atbildi, balsi vai emoji (AFTER trigeri: RLS atsaka ne-biedram pirmā).
--   4. soft_delete_post, soft_delete_comment, moderate_report: lietotājs ir parametrs, rls failā rpc_* ar auth.uid().
--   5. attachment_visible un Storage tīrīšana: izdzēstas tēmas un atbildes faili kā izdzēstas ziņas faili.
--   6. Skati viesim bez izdzēstām tēmām un atbildēm.
--   7. guard_attachment_link (v14) labojums: faila rindas dzēšana krita, ja failam bija tēma vai atbilde.

-- ============================================================
-- 1. Kolonnas
-- ============================================================
-- deleted_by: kurš izdzēsa. Ja šī cilvēka profilu dzēš, rinda paliek izdzēsta, deleted_by kļūst null.
alter table posts
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid references profiles(id) on delete set null;
alter table comments
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid references profiles(id) on delete set null;

alter table posts drop constraint if exists posts_deleted_by_needs_deleted_at;
alter table posts add constraint posts_deleted_by_needs_deleted_at check (deleted_at is not null or deleted_by is null);
alter table comments drop constraint if exists comments_deleted_by_needs_deleted_at;
alter table comments add constraint comments_deleted_by_needs_deleted_at check (deleted_at is not null or deleted_by is null);

-- Tīrīšana meklē izdzēstās rindas ar failu.
create index if not exists posts_deleted_at on posts (deleted_at) where deleted_at is not null;
create index if not exists comments_deleted_at on comments (deleted_at) where deleted_at is not null;

-- ============================================================
-- 2. Izdzēstu nevar atjaunot un labot
-- ============================================================
-- Atļauts: deleted_by uz null, kad dzēsēja profils jau izdzēsts (ārējā atslēga "on delete set null").
-- Tēmai pēc dzēšanas mainās tikai score (balss noņemšana) un attachment_id (tīrīšana, "on delete set null").
-- Atbildei body var mainīt guard_attachment_link ("Fails izdzēsts."), pārlūkam atbilžu labošanas tiesību nav (v13).
create or replace function guard_soft_delete() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_what text := case tg_table_name when 'posts' then 'tēmu' else 'atbildi' end;
begin
  if old.deleted_at is null then
    return new;
  end if;
  if new.deleted_at is distinct from old.deleted_at
     or (new.deleted_by is distinct from old.deleted_by
         and not (new.deleted_by is null and not exists (select 1 from profiles where id = old.deleted_by))) then
    raise exception 'Izdzēstu % nevar atjaunot', v_what using errcode = 'P0001';
  end if;
  -- Atsevišķs if: PL/pgSQL nolasa visus new laukus pirms izteiksmes, atbildei title nav.
  if tg_table_name = 'posts' then
    if (new.title, new.body, new.tags, new.gif_id, new.club_id, new.channel_id, new.author_id)
       is distinct from (old.title, old.body, old.tags, old.gif_id, old.club_id, old.channel_id, old.author_id) then
      raise exception 'Izdzēstu tēmu nevar labot' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists posts_guard_soft_delete on posts;
create trigger posts_guard_soft_delete before update on posts
for each row execute function guard_soft_delete();
drop trigger if exists comments_guard_soft_delete on comments;
create trigger comments_guard_soft_delete before update on comments
for each row execute function guard_soft_delete();

-- ============================================================
-- 3. Izdzēstai tēmai nevar atbildēt, balsot, reaģēt
-- ============================================================
-- AFTER trigeri (kā v11 emoji): tie darbojas pēc RLS WITH CHECK, tāpēc ne-biedrs privātā grupā saņem RLS atteikumu
-- un neuzzina, ka tēma ir izdzēsta.
-- Slēdzenes: "for share" atbildēm (vienlaicīgas atbildes viena otru negaida), "for no key update" balsīm
-- (update_post_score tūlīt maina to pašu rindu). Dzēšana tur "for no key update", tāpēc atbilde, kas sākās
-- pirms dzēšanas commit, gaida un pēc tam redz deleted_at.
create or replace function guard_comment_target() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_deleted timestamptz;
begin
  select deleted_at into v_deleted from posts where id = new.post_id for share;
  if v_deleted is not null then
    raise exception 'Izdzēstai tēmai nevar atbildēt' using errcode = 'P0001';
  end if;
  if new.parent_id is not null then
    select deleted_at into v_deleted from comments where id = new.parent_id for share;
    if v_deleted is not null then
      raise exception 'Izdzēstai atbildei nevar atbildēt' using errcode = 'P0001';
    end if;
  end if;
  return null;
end $$;

drop trigger if exists comments_target_alive on comments;
create trigger comments_target_alive after insert on comments
for each row execute function guard_comment_target();

create or replace function guard_vote_target() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_deleted timestamptz;
begin
  select deleted_at into v_deleted from posts where id = new.post_id for no key update;
  if v_deleted is not null then
    raise exception 'Izdzēstai tēmai nevar balsot' using errcode = 'P0001';
  end if;
  return null;
end $$;

drop trigger if exists votes_target_alive on votes;
create trigger votes_target_alive after insert or update on votes
for each row execute function guard_vote_target();

-- v11 funkcija (20261208020000_v11_emoji_hardening_core.sql) plus izdzēsta tēma, atbilde vai atbildes tēma.
create or replace function check_emoji_reaction_after() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_max_distinct constant integer  := 20;
  c_rate_limit   constant integer  := 30;
  c_rate_window  constant interval := interval '60 seconds';
  c_log_keep     constant interval := interval '10 minutes';
  v_deleted_at   timestamptz;
  v_post         uuid;
  v_distinct     integer;
  v_recent       integer;
begin
  -- Mērķa rindas slēdzene: divas vienlaicīgas reakcijas neapiet 20 emoji limitu.
  -- Otrā transakcija gaida pirmās commit un tad skaita ar jaunu momentuzņēmumu (READ COMMITTED).
  -- no key update nekonfliktē ar FK key share slēdzeni, ko šīs pašas rindas FK pārbaude jau paņēma.
  if new.message_id is not null then
    select deleted_at into v_deleted_at from messages where id = new.message_id for no key update;
    if v_deleted_at is not null then
      raise exception 'Dzēstai ziņai nevar pievienot reakciju';
    end if;
  elsif new.post_id is not null then
    select deleted_at into v_deleted_at from posts where id = new.post_id for no key update;
    if v_deleted_at is not null then
      raise exception 'Izdzēstai tēmai nevar pievienot reakciju' using errcode = 'P0001';
    end if;
  elsif new.comment_id is not null then
    select deleted_at, post_id into v_deleted_at, v_post from comments where id = new.comment_id for no key update;
    if v_deleted_at is not null then
      raise exception 'Izdzēstai atbildei nevar pievienot reakciju' using errcode = 'P0001';
    end if;
    if (select deleted_at from posts where id = v_post) is not null then
      raise exception 'Izdzēstai tēmai nevar pievienot reakciju' using errcode = 'P0001';
    end if;
  end if;

  -- Ierobežojums ir pēc ievietošanas: mērķim nav vairāk par 20 dažādām emoji.
  select count(distinct emoji) into v_distinct
  from emoji_reactions
  where message_id is not distinct from new.message_id
    and post_id    is not distinct from new.post_id
    and comment_id is not distinct from new.comment_id;
  if v_distinct > c_max_distinct then
    raise exception 'Ne vairāk kā 20 dažādu reakciju';
  end if;

  if not new.is_demo then
    -- Lietotāja slēdzene sakārto viņa vienlaicīgās reakcijas (no key update, kā v11).
    perform 1 from profiles where id = new.user_id for no key update;
    insert into emoji_reaction_log (user_id, at) values (new.user_id, now());
    delete from emoji_reaction_log where user_id = new.user_id and at < now() - c_log_keep;
    select count(*) into v_recent
    from emoji_reaction_log
    where user_id = new.user_id and at > now() - c_rate_window;
    if v_recent > c_rate_limit then
      raise exception 'Pārāk ātri. Pagaidi minūti.';
    end if;
  end if;
  return null;
end $$;

revoke execute on function guard_soft_delete(), guard_comment_target(), guard_vote_target(),
  check_emoji_reaction_after() from public;

-- ============================================================
-- 4. Dzēšana un ziņojumu izskatīšana
-- ============================================================
-- Tiesības no tabulām, nevis no auth.uid(): lokālais tests sauc ar lietotāju kā parametru.
create or replace function vaibo_is_global_admin(p_user uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select coalesce((select is_global_admin from profiles where id = p_user), false)
$$;

-- Grupas administrators vai globālais administrators (tas pats, ko is_club_admin rls.sql).
create or replace function vaibo_is_club_moderator(p_club uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select vaibo_is_global_admin(p_user)
      or exists (select 1 from club_members where club_id = p_club and user_id = p_user and role = 'admin')
$$;

-- Tas pats, ko can_read_club v2_rls.
create or replace function vaibo_can_read_club(p_club uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (select 1 from clubs where id = p_club and visibility = 'public')
      or exists (select 1 from club_members where club_id = p_club and user_id = p_user)
      or vaibo_is_global_admin(p_user)
$$;

-- Atgriež deleted_at. Atkārtots izsaukums neko nemaina un atgriež pirmās dzēšanas laiku.
-- Kļūdas (P0001): "Tēma nav atrasta" arī tad, ja lietotājs tēmu neredz (privāta grupa, jau izdzēsta),
-- lai kļūda neatklāj, ka rinda eksistē. "Tēmu dzēš autors vai grupas administrators", ja redz, bet nedrīkst.
-- "for no key update": id nemainās, tāpēc jaunas atbildes FK pārbaude (key share) dzēšanu negaida.
create or replace function soft_delete_post(p_post uuid, p_user uuid) returns timestamptz
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v record;
begin
  select id, club_id, author_id, deleted_at into v from posts where id = p_post for no key update;
  if not found or p_user is null then
    raise exception 'Tēma nav atrasta' using errcode = 'P0001';
  end if;
  if v.author_id = p_user or vaibo_is_club_moderator(v.club_id, p_user) then
    if v.deleted_at is null then
      update posts set deleted_at = now(), deleted_by = p_user where id = p_post returning deleted_at into v.deleted_at;
    end if;
    return v.deleted_at;
  end if;
  if v.deleted_at is not null or not vaibo_can_read_club(v.club_id, p_user) then
    raise exception 'Tēma nav atrasta' using errcode = 'P0001';
  end if;
  raise exception 'Tēmu dzēš autors vai grupas administrators' using errcode = 'P0001';
end $$;

-- Tas pats atbildei. Grupa nāk no tēmas. Izdzēstas tēmas atbildi parasts lietotājs neredz.
create or replace function soft_delete_comment(p_comment uuid, p_user uuid) returns timestamptz
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v record;
begin
  select cm.id, cm.author_id, cm.deleted_at, p.club_id, p.deleted_at as post_deleted_at into v
  from comments cm join posts p on p.id = cm.post_id
  where cm.id = p_comment
  for no key update of cm;
  if not found or p_user is null then
    raise exception 'Atbilde nav atrasta' using errcode = 'P0001';
  end if;
  if v.author_id = p_user or vaibo_is_club_moderator(v.club_id, p_user) then
    if v.deleted_at is null then
      update comments set deleted_at = now(), deleted_by = p_user where id = p_comment returning deleted_at into v.deleted_at;
    end if;
    return v.deleted_at;
  end if;
  if v.deleted_at is not null or v.post_deleted_at is not null or not vaibo_can_read_club(v.club_id, p_user) then
    raise exception 'Atbilde nav atrasta' using errcode = 'P0001';
  end if;
  raise exception 'Atbildi dzēš autors vai grupas administrators' using errcode = 'P0001';
end $$;

-- Ziņojuma izskatīšana. Tikai globālais administrators.
--   remove:  mīksti dzēš mērķi (message, post, comment) un atzīmē resolved šo un visus atvērtos ziņojumus
--            par to pašu mērķi. Der arī jau izskatītam ziņojumam (agrāk atzīmēts bez noņemšanas).
--   dismiss: atzīmē dismissed tikai šo ziņojumu. Jau atrisinātu (resolved) noraidīt nevar.
-- Atgriež jsonb: report_id, action, status, target_type, target_id, target_found (mērķa rinda eksistē),
-- target_removed (mērķis izdzēsts šajā izsaukumā), reports_closed (cik ziņojumiem šajā izsaukumā mainījās statuss).
create or replace function moderate_report(p_report uuid, p_user uuid, p_action text) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  r         reports;
  v_found   boolean := false;
  v_removed boolean := false;
  v_closed  integer := 0;
begin
  if not vaibo_is_global_admin(p_user) then
    raise exception 'Ziņojumus izskata tikai globālais administrators' using errcode = 'P0001';
  end if;
  if p_action is null or p_action not in ('remove', 'dismiss') then
    raise exception 'Darbība ir remove vai dismiss' using errcode = 'P0001';
  end if;
  select * into r from reports where id = p_report for update;
  if not found then
    raise exception 'Ziņojums nav atrasts' using errcode = 'P0001';
  end if;

  if p_action = 'dismiss' then
    if r.status = 'resolved' then
      raise exception 'Ziņojums jau ir atrisināts, saturs noņemts' using errcode = 'P0001';
    end if;
    if r.status = 'open' then
      update reports set status = 'dismissed', handled_by = p_user where id = r.id;
      v_closed := 1;
    end if;
    return jsonb_build_object('report_id', r.id, 'action', p_action, 'status', 'dismissed',
      'target_type', r.target_type, 'target_id', r.target_id,
      'target_found', null, 'target_removed', false, 'reports_closed', v_closed);
  end if;

  if r.target_type = 'ship' then
    raise exception 'Projektu šeit noņemt nevar. To dara projektu izskatīšanā.' using errcode = 'P0001';
  elsif r.target_type = 'profile' then
    raise exception 'Profilu šeit noņemt nevar. Kontu dzēš Supabase Auth panelī.' using errcode = 'P0001';
  elsif r.target_type = 'message' then
    update messages set deleted_at = now() where id = r.target_id and deleted_at is null;
    v_removed := found;
    v_found := v_removed or exists (select 1 from messages where id = r.target_id);
  elsif r.target_type = 'post' then
    update posts set deleted_at = now(), deleted_by = p_user where id = r.target_id and deleted_at is null;
    v_removed := found;
    v_found := v_removed or exists (select 1 from posts where id = r.target_id);
  elsif r.target_type = 'comment' then
    update comments set deleted_at = now(), deleted_by = p_user where id = r.target_id and deleted_at is null;
    v_removed := found;
    v_found := v_removed or exists (select 1 from comments where id = r.target_id);
  end if;

  update reports set status = 'resolved', handled_by = p_user
   where target_type = r.target_type and target_id = r.target_id
     and (status = 'open' or id = r.id) and status <> 'resolved';
  get diagnostics v_closed = row_count;

  return jsonb_build_object('report_id', r.id, 'action', p_action, 'status', 'resolved',
    'target_type', r.target_type, 'target_id', r.target_id,
    'target_found', v_found, 'target_removed', v_removed, 'reports_closed', v_closed);
end $$;

revoke execute on function vaibo_is_global_admin(uuid), vaibo_is_club_moderator(uuid, uuid),
  vaibo_can_read_club(uuid, uuid), soft_delete_post(uuid, uuid), soft_delete_comment(uuid, uuid),
  moderate_report(uuid, uuid, text) from public;

-- ============================================================
-- 5. Faili: redzamība un tīrīšana
-- ============================================================
-- v14 funkcija plus: izdzēstas tēmas un atbildes failu (arī izdzēstas tēmas atbildes failu)
-- redz tikai globālais administrators un augšupielādētājs, tāpat kā izdzēstas ziņas failu.
create or replace function attachment_visible(p_attachment uuid, p_user uuid) returns boolean
language plpgsql stable security definer set search_path = public, pg_temp as $$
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
      or exists (select 1 from comments cm join posts p on p.id = cm.post_id
                 where cm.attachment_id = p_attachment
                   and ((cm.deleted_at is null and p.deleted_at is null) or v_admin))
      or exists (select 1 from posts where attachment_id = p_attachment and (deleted_at is null or v_admin));
end $$;

-- v16 funkcija plus 'deleted_post' un 'deleted_comment'. attachments_gc_candidates un attachments_gc_delete
-- sauc šo funkciju, tāpēc tās mainīt nevajag.
-- Atbilde skaitās izdzēsta no agrākā no diviem laikiem: atbildes vai tās tēmas deleted_at.
-- Fails paliek, kamēr ir atvērts ziņojums par ziņu, tēmu vai atbildi (atbildei arī par tās tēmu).
create or replace function attachment_gc_reason(
  p_attachment   uuid,
  p_unlinked_age interval,
  p_deleted_age  interval
) returns text
language sql stable security definer set search_path = public, pg_temp as $$
  select case
    when a.created_at < now() - p_unlinked_age and not attachment_in_use(a.id) then 'unlinked'
    when exists (
      select 1 from messages m
      where m.attachment_id = a.id
        and m.deleted_at is not null
        and m.deleted_at < now() - p_deleted_age
        and not exists (select 1 from reports r
                        where r.target_type = 'message' and r.target_id = m.id and r.status = 'open')
    ) then 'deleted_message'
    when exists (
      select 1 from posts p
      where p.attachment_id = a.id
        and p.deleted_at is not null
        and p.deleted_at < now() - p_deleted_age
        and not exists (select 1 from reports r
                        where r.target_type = 'post' and r.target_id = p.id and r.status = 'open')
    ) then 'deleted_post'
    when exists (
      select 1 from comments cm join posts p on p.id = cm.post_id
      where cm.attachment_id = a.id
        and least(cm.deleted_at, p.deleted_at) < now() - p_deleted_age
        and not exists (select 1 from reports r
                        where r.status = 'open'
                          and ((r.target_type = 'comment' and r.target_id = cm.id)
                               or (r.target_type = 'post' and r.target_id = p.id)))
    ) then 'deleted_comment'
  end
  from attachments a
  where a.id = p_attachment
$$;

-- v14 funkcija ar vienu labojumu. Bija: "tg_table_name = 'messages' and ... new.sticker_id ..." vienā izteiksmē.
-- PL/pgSQL nolasa visus new laukus pirms izteiksmes, tāpēc tēmai un atbildei (nav sticker_id) bija kļūda
-- "record new has no field sticker_id" un faila rindas dzēšana neizdevās (tīrīšana, demo dzēšana).
-- Līdz v18 to neviens nesasniedza: tēma ar failu tika dzēsta pilnībā, fails kļuva nepiesaistīts.
create or replace function guard_attachment_link() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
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
      if tg_table_name = 'messages' then
        if coalesce(char_length(trim(new.body)), 0) = 0 and new.sticker_id is null and new.gif_id is null then
          new.deleted_at := coalesce(new.deleted_at, now());
        end if;
      elsif tg_table_name = 'comments' then
        if char_length(trim(new.body)) = 0 and new.gif_id is null then
          new.body := 'Fails izdzēsts.';
        end if;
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

revoke execute on function guard_attachment_link() from public;
revoke execute on function attachment_visible(uuid, uuid) from public;
revoke execute on function attachment_gc_reason(uuid, interval, interval) from public;

-- ============================================================
-- 6. Skati viesim bez izdzēstā
-- ============================================================
-- Kolonnas tādas pašas kā v14 (20261208050100_v14_attachments_rls.sql) un v10, tikai filtrs.
-- Skati ir šeit (nevis rls failā), lai lokālais tests tos pārbauda. Tiesības kā v6 public_channels.
create or replace view public_posts as
select p.id, p.club_id, c.slug as club_slug, c.name as club_name, c.color as club_color,
       p.title, p.body, p.tags, p.score, a.username as author,
       (select count(*) from comments cm where cm.post_id = p.id and cm.deleted_at is null)::integer as reply_count,
       p.created_at, p.gif_id, p.attachment_id
from posts p
join clubs c on c.id = p.club_id and c.visibility = 'public'
join profiles a on a.id = p.author_id
where p.deleted_at is null;

create or replace view public_comments as
select cm.id, cm.post_id, cm.parent_id, a.username as author, cm.body, cm.created_at, cm.gif_id, cm.attachment_id
from comments cm
join posts p on p.id = cm.post_id
join clubs c on c.id = p.club_id and c.visibility = 'public'
join profiles a on a.id = cm.author_id
where cm.deleted_at is null and p.deleted_at is null;

create or replace view public_emoji_reactions as
select er.post_id, er.comment_id, er.emoji, count(*)::integer as n
from emoji_reactions er
left join comments cm on cm.id = er.comment_id
join posts p on p.id = coalesce(er.post_id, cm.post_id)
join clubs c on c.id = p.club_id and c.visibility = 'public'
where er.message_id is null and p.deleted_at is null and cm.deleted_at is null
group by er.post_id, er.comment_id, er.emoji;

do $$
begin
  revoke all on public_posts, public_comments, public_emoji_reactions from public;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public_posts, public_comments, public_emoji_reactions from anon, authenticated;
    grant select on public_posts, public_comments, public_emoji_reactions to anon, authenticated;
  end if;
end $$;

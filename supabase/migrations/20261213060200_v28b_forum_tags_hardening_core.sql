-- v28b: grupu birku drošības labojumi (drosibas-audits pēc v28). Darbojas gan Supabase, gan tīrā PostgreSQL 16.
-- Politikas un kolonnu tiesības: 20261213060300_v28b_forum_tags_hardening_rls.sql. Atkārtota palaišana ir droša.
--   1. vaibo_club_tag_has_public_post: birkai ir vismaz 1 neizdzēsta tēma publiskā grupā (galvenajā forumā).
--      Politika read_club_tags to sauc, lai ne-biedrs redz privātas grupas birku tikai tad, ja tā ir publicēta tēmā.
--   2. vaibo_create_club_tag: kļūdu teksti ar punktu beigās, "defises".

create or replace function vaibo_club_tag_has_public_post(p_tag uuid) returns boolean
language sql stable security definer set search_path = public, pg_temp as $$
  select exists (
    select 1 from post_club_tags pt
    join posts p on p.id = pt.post_id and p.deleted_at is null
    join clubs c on c.id = p.club_id and c.visibility = 'public'
    where pt.tag_id = p_tag)
$$;

create or replace function vaibo_create_club_tag(p_user uuid, p_club uuid, p_slug text, p_name text) returns uuid
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_name text := btrim(coalesce(p_name, ''));
  v_slug text := lower(btrim(coalesce(p_slug, '')));
  v_id   uuid;
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from clubs where id = p_club) then
    raise exception 'Grupa nav atrasta.' using errcode = 'P0001';
  end if;
  if not vaibo_is_global_admin(p_user)
     and not exists (select 1 from club_members where club_id = p_club and user_id = p_user and role = 'admin') then
    raise exception 'Birku var izveidot tikai grupas administrators.' using errcode = 'P0001';
  end if;
  if v_slug !~ '^[a-z0-9-]{2,30}$' then
    raise exception 'Birkas adresē var būt 2 līdz 30 mazie latīņu burti, cipari vai defises.' using errcode = 'P0001';
  end if;
  if not vaibo_text_ok(v_name, 1, 30) then
    raise exception 'Birkas nosaukumā var būt 1 līdz 30 zīmes.' using errcode = 'P0001';
  end if;
  if exists (select 1 from club_tags where slug = v_slug) then
    raise exception 'Tāda birka jau ir.' using errcode = 'P0001';
  end if;
  insert into club_tags (club_id, slug, name, created_by)
  values (p_club, v_slug, v_name, p_user)
  returning id into v_id;
  return v_id;
end $$;

revoke execute on function vaibo_club_tag_has_public_post(uuid), vaibo_create_club_tag(uuid, uuid, text, text) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke execute on function vaibo_create_club_tag(uuid, uuid, text, text) from anon, authenticated';
    execute 'revoke execute on function vaibo_club_tag_has_public_post(uuid) from anon';
    execute 'grant execute on function vaibo_club_tag_has_public_post(uuid) to authenticated';
  end if;
end $$;

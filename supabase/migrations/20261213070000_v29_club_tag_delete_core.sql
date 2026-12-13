-- v29: grupas birkas dzēšana. Darbojas gan Supabase, gan tīrā PostgreSQL 16.
-- Pārlūka rpc: 20261213070100_v29_club_tag_delete_rls.sql. Atkārtota palaišana ir droša.
--   vaibo_delete_club_tag: dzēš grupas administrators vai globālais administrators. Grupai paliek vismaz 1 birka.
--   post_club_tags saites izdzēš ārējā atslēga (on delete cascade), tēmas paliek.
--   Grupas rinda tiek slēgta pirms skaitīšanas, tāpēc divas vienlaicīgas dzēšanas neizdzēš pēdējās 2 birkas.
--   for no key update (kā check_club_tag un v27b): neslēdz ārējo atslēgu key share, bet divas dzēšanas iet pēc kārtas.

create or replace function vaibo_delete_club_tag(p_user uuid, p_tag uuid) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_min_per_club constant integer := 1;
  v_club  uuid;
  v_count integer;
begin
  if p_user is null then
    raise exception 'Vispirms ienāc.' using errcode = 'P0001';
  end if;
  select club_id into v_club from club_tags where id = p_tag;
  if not found then
    raise exception 'Birka nav atrasta.' using errcode = 'P0001';
  end if;
  if not vaibo_is_global_admin(p_user)
     and not exists (select 1 from club_members where club_id = v_club and user_id = p_user and role = 'admin') then
    raise exception 'Birku var dzēst tikai grupas administrators.' using errcode = 'P0001';
  end if;
  perform 1 from clubs where id = v_club for no key update;
  select count(*) into v_count from club_tags where club_id = v_club;
  if v_count <= c_min_per_club then
    raise exception 'Grupai jāpaliek vismaz vienai birkai.' using errcode = 'P0001';
  end if;
  delete from club_tags where id = p_tag and club_id = v_club;
  if not found then
    raise exception 'Birka nav atrasta.' using errcode = 'P0001';
  end if;
end $$;

revoke execute on function vaibo_delete_club_tag(uuid, uuid) from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke execute on function vaibo_delete_club_tag(uuid, uuid) from anon, authenticated';
  end if;
end $$;

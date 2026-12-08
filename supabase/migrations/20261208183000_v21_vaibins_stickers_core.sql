-- v21: 6 Vaibiņa uzlīmes uzlīmju albumā (BACKLOG punkts 33, maskots apstiprināts 08.12.).
-- Vaibiņa uzlīmes nopelna par citām uzlīmēm. Skaitās lietotāja uzlīmes, kuru slugs nesākas ar 'vaibins-'.
--   1 uzlīme: vaibins-sveiks, 2: vaibins-pamats, 4: vaibins-mirklis, 6: vaibins-muzika, 8: vaibins-ups, 10: vaibins-kapuce.
-- Trigeris piešķir visus sasniegtos sliekšņus, tāpēc lēciens no 3 uz 5 uzlīmēm dod arī mirklis.
-- grant_sticker ir idempotents (on conflict do nothing). Vaibiņa uzlīmes ieliktais trigeris uzreiz iziet: rekursijas nav.
-- Divi vienlaicīgi ieraksti vienam lietotājam iet pēc kārtas (konsultatīvā slēdzene), citādi abi redzētu vecu skaitu
-- un slieksnis paliktu nepiešķirts.

insert into stickers (slug, name, rarity, animated, plus_only, image_path) values
('vaibins-sveiks',  'Vaibiņš māj',            'parasta', false, false, '/vaibins/sveiks.svg'),
('vaibins-pamats',  'Vaibiņš',                'parasta', false, false, '/vaibins/pamats.svg'),
('vaibins-mirklis', 'Vaibiņš piemiedz aci',   'reta',    false, false, '/vaibins/mirklis.svg'),
('vaibins-muzika',  'Vaibiņš klausās mūziku', 'reta',    false, false, '/vaibins/muzika.svg'),
('vaibins-ups',     'Vaibiņš pārsteigts',     'reta',    false, false, '/vaibins/ups.svg'),
('vaibins-kapuce',  'Vaibiņš kapucē',         'holo',    false, false, '/vaibins/kapuce.svg')
on conflict (slug) do nothing;

-- Piešķir visas Vaibiņa uzlīmes, ko lietotāja pārējo uzlīmju skaits ļauj. Atgriež jauno uzlīmju skaitu.
create or replace function vaibo_grant_vaibins(p_user uuid) returns integer
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_count   integer;
  v_granted integer := 0;
  v_step    record;
begin
  perform pg_advisory_xact_lock(hashtextextended('vaibo_vaibins:' || p_user::text, 0));
  select count(*)::integer into v_count
  from user_stickers us
  join stickers s on s.id = us.sticker_id
  where us.user_id = p_user and s.slug not like 'vaibins-%';

  for v_step in
    select t.slug
    from (values (1, 'vaibins-sveiks'), (2, 'vaibins-pamats'), (4, 'vaibins-mirklis'),
                 (6, 'vaibins-muzika'), (8, 'vaibins-ups'), (10, 'vaibins-kapuce')) as t(needed, slug)
    where t.needed <= v_count
    order by t.needed
  loop
    if grant_sticker(p_user, v_step.slug, 'vaibins') then
      v_granted := v_granted + 1;
    end if;
  end loop;
  return v_granted;
end $$;

create or replace function sticker_on_sticker() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if exists (select 1 from stickers where id = new.sticker_id and slug like 'vaibins-%') then
    return null;
  end if;
  perform vaibo_grant_vaibins(new.user_id);
  return null;
end $$;

drop trigger if exists user_stickers_vaibins on user_stickers;
create trigger user_stickers_vaibins after insert on user_stickers
  for each row execute function sticker_on_sticker();

-- Pārlūks šīs funkcijas izsaukt nedrīkst: ar vaibo_grant_vaibins(svešs ID) varētu dalīt uzlīmes citiem.
-- Lokāli lomu anon un authenticated var nebūt, tāpēc tām atņem tikai, ja tās ir. Pilnais atņemšanas fails ir _rls.sql.
revoke execute on function vaibo_grant_vaibins(uuid), sticker_on_sticker() from public;
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'anon')
     and exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'revoke execute on function vaibo_grant_vaibins(uuid), sticker_on_sticker() from anon, authenticated';
  end if;
end $$;

-- Esošie lietotāji saņem to, ko viņu pašreizējais uzlīmju skaits jau ļauj.
do $$
declare
  v_user uuid;
begin
  for v_user in select distinct user_id from user_stickers loop
    perform vaibo_grant_vaibins(v_user);
  end loop;
end $$;

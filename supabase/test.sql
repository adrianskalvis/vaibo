-- Vaibo: pārbaudes. TIKAI lokālam PostgreSQL: schema.sql + seed.sql, BEZ rls.sql
-- (rls.sql piesaista profilus Supabase auth.users, tāpēc testa lietotājus tur nevar ielikt).
--   psql "$DATABASE_URL" -f test.sql      Daļai testu JĀIZMET kļūda, tā ir pareiza uzvedība.
\set ON_ERROR_STOP off
insert into profiles (id, username, is_minor, is_global_admin) values
('00000000-0000-0000-0000-000000000001', 'adrians', false, true),
('00000000-0000-0000-0000-000000000002', 'anna', true, false),
('00000000-0000-0000-0000-000000000003', 'janis', true, false),
('00000000-0000-0000-0000-000000000004', 'elza', false, false),
('00000000-0000-0000-0000-000000000005', 'karlis', true, false),
('00000000-0000-0000-0000-000000000006', 'marta', false, false),
('00000000-0000-0000-0000-000000000007', 'edgars', true, false);
update club_members set role = 'admin'
where user_id = '00000000-0000-0000-0000-000000000001' and club_id = (select id from clubs where is_main);
insert into club_members (club_id, user_id, role)
select (select id from clubs where slug = 'vtdt-web'), id,
       case when username in ('adrians','anna','janis','elza','karlis') then 'admin' else 'member' end
from profiles where username <> 'edgars';
\echo '1. Galvenais klubs: visi 7 biedri'
select count(*) = 7 as ok from club_members where club_id = (select id from clubs where is_main);

\echo '2. Sestais admins klubā vtdt-web: jābūt kļūdai'
update club_members set role = 'admin'
where user_id = '00000000-0000-0000-0000-000000000006'
  and club_id = (select id from clubs where slug = 'vtdt-web');

\echo '3. Parasts lietotājs par galvenā kluba adminu: jābūt kļūdai'
update club_members set role = 'admin'
where user_id = '00000000-0000-0000-0000-000000000002'
  and club_id = (select id from clubs where is_main);

\echo '4. Vietu limits: 2 vietas, 3 cilvēki'
select register_for_event((select id from events where title = 'Python darbnīca'), '00000000-0000-0000-0000-000000000002') as anna;
select register_for_event((select id from events where title = 'Python darbnīca'), '00000000-0000-0000-0000-000000000003') as janis;
select register_for_event((select id from events where title = 'Python darbnīca'), '00000000-0000-0000-0000-000000000004') as elza_waitlist;
select taken = 2 and waitlist = 1 as ok from event_seats where title = 'Python darbnīca';

\echo '5. Dubulta pieteikšanās: jābūt kļūdai'
select register_for_event((select id from events where title = 'Python darbnīca'), '00000000-0000-0000-0000-000000000002');

\echo '6. Anna atsakās, Elza pāriet no gaidītājiem'
select cancel_registration((select id from events where title = 'Python darbnīca'), '00000000-0000-0000-0000-000000000002');
select status = 'confirmed' as ok from registrations r join profiles p on p.id = r.user_id
where p.username = 'elza' and event_id = (select id from events where title = 'Python darbnīca');

\echo '7. Hakatons vēl nav atvērts: jābūt kļūdai'
select register_for_event((select id from events where title = 'Web hakatons'), '00000000-0000-0000-0000-000000000005');

\echo '8. Stripe webhook divreiz: 1 maksājums, aktīvs abonements'
select record_payment('00000000-0000-0000-0000-000000000005', 'pi_test_001', 399, 'cus_1', 'sub_1', now() + interval '30 days');
select record_payment('00000000-0000-0000-0000-000000000005', 'pi_test_001', 399, 'cus_1', 'sub_1', now() + interval '30 days');
select (select count(*) from payments) = 1 and (select status from subscriptions) = 'active' as ok;

\echo '9. Vaibo+ var pieteikties hakatonam 24h agrāk'
update events set opens_at = now() + interval '10 hours' where title = 'Web hakatons';
select register_for_event((select id from events where title = 'Web hakatons'), '00000000-0000-0000-0000-000000000005') as karlis_plus;

\echo '10. Maksājuma dzēšana: jābūt kļūdai'
delete from payments;

\echo '11. Daily uzdevums: XP un streak'
select complete_quest((select id from daily_quests limit 1), '00000000-0000-0000-0000-000000000002') as streak;
select xp = 20 as ok from profiles where username = 'anna';

\echo '12. Izloze: Vaibo+ saņem 2x biļetes, uzvarētājs ir noteikts'
insert into raffles (title, prize, draw_at) values ('Decembra izloze', '1 mēnesis Vaibo+', now());
select grant_tickets((select id from raffles), '00000000-0000-0000-0000-000000000005', 3) = 6 as plus_ok;
select grant_tickets((select id from raffles), '00000000-0000-0000-0000-000000000002', 3) = 3 as free_ok;
select draw_raffle((select id from raffles)) is not null as ok;
select draw_raffle((select id from raffles)) = (select winner_id from raffles) as same_winner_ok;

\echo '13. Balvu plaukts: Annai 20 XP, uzlīmes maksā 100: jābūt kļūdai'
select redeem_prize((select id from prizes where title = 'Uzlīmju paka'), '00000000-0000-0000-0000-000000000002');

\echo '14. Pēc +100 XP: balva pasūtīta, atlikums 20 XP, noliktavā 49'
select award_xp('00000000-0000-0000-0000-000000000002', 'admin', 100);
select redeem_prize((select id from prizes where title = 'Uzlīmju paka'), '00000000-0000-0000-0000-000000000002') is not null as ok;
select xp = 20 as ok from profiles where username = 'anna';
select stock = 49 as ok from prizes where title = 'Uzlīmju paka';

-- ============================================================
-- v2 (supabase/migrations/20261207100000_v2_core.sql)
-- ============================================================
\echo '15. Jaunai grupai automātiski #čats un #forums, seed grupām arī'
insert into clubs (slug, name) values ('testa-grupa', 'Testa grupa');
select count(*) = 2 and bool_and(slug in ('cats','forums')) as ok
from channels where club_id = (select id from clubs where slug = 'testa-grupa');
select count(*) = 4 as seed_ok from channels where club_id in (select id from clubs where slug in ('vaibo','vtdt-web'));

\echo '16. Tēma bez kanāla nonāk grupas forumā'
insert into posts (club_id, author_id, title, body)
values ((select id from clubs where slug = 'vtdt-web'), '00000000-0000-0000-0000-000000000002', 'Pirmā tēma', 'Sveiki');
select ch.kind = 'forum' and ch.club_id = p.club_id as ok
from posts p join channels ch on ch.id = p.channel_id where p.title = 'Pirmā tēma';

\echo '17. Tēma čata kanālā: jābūt kļūdai'
insert into posts (club_id, channel_id, author_id, title, body)
values ((select id from clubs where slug = 'vtdt-web'),
        (select id from channels where slug = 'cats' and club_id = (select id from clubs where slug = 'vtdt-web')),
        '00000000-0000-0000-0000-000000000002', 'Nepareizs kanāls', 'x');

\echo '18. Ziņa foruma kanālā: jābūt kļūdai'
insert into messages (channel_id, author_id, body)
values ((select id from channels where slug = 'forums' and club_id = (select id from clubs where slug = 'vtdt-web')),
        '00000000-0000-0000-0000-000000000003', 'čau');

\echo '19. 10 ziņas 10 sekundēs der, 11. ziņa: jābūt kļūdai'
insert into messages (channel_id, author_id, body)
select (select id from channels where slug = 'cats' and club_id = (select id from clubs where slug = 'vtdt-web')),
       '00000000-0000-0000-0000-000000000003', 'ziņa ' || n
from generate_series(1, 10) n;
select count(*) = 10 as ok from messages where author_id = '00000000-0000-0000-0000-000000000003';
insert into messages (channel_id, author_id, body)
values ((select id from channels where slug = 'cats' and club_id = (select id from clubs where slug = 'vtdt-web')),
        '00000000-0000-0000-0000-000000000003', 'vienpadsmitā');

\echo '20. Ziņa ar uzlīmi, kuras autoram nav: jābūt kļūdai'
insert into messages (channel_id, author_id, sticker_id)
values ((select id from channels where slug = 'cats' and club_id = (select id from clubs where slug = 'vtdt-web')),
        '00000000-0000-0000-0000-000000000007', (select id from stickers where slug = 'kaktuss'));

\echo '21. Uz vāka sveša uzlīme: jābūt kļūdai (FK)'
insert into profile_stickers (user_id, sticker_id, x, y)
values ('00000000-0000-0000-0000-000000000007', (select id from stickers where slug = 'kaktuss'), 50, 50);

\echo '22. grant_sticker: pirmoreiz true, otrreiz false, viena rinda'
select grant_sticker('00000000-0000-0000-0000-000000000002', 'kaktuss', 'admin') as first_ok;
select not grant_sticker('00000000-0000-0000-0000-000000000002', 'kaktuss', 'admin') as second_ok;
select count(*) = 1 as ok from user_stickers
where user_id = '00000000-0000-0000-0000-000000000002' and sticker_id = (select id from stickers where slug = 'kaktuss');

\echo '23. Vaibo+ uzlīme bez Vaibo+: jābūt kļūdai'
select grant_sticker('00000000-0000-0000-0000-000000000007', 'rakete', 'veikals');

\echo '24. record_payment pagarina plus_until, is_plus = true'
select record_payment('00000000-0000-0000-0000-000000000005', 'pi_test_002', 399, 'cus_1', 'sub_1', now() + interval '60 days');
select plus_until > now() + interval '59 days' as ok from profiles where username = 'karlis';
select is_plus('00000000-0000-0000-0000-000000000005') as ok;
select not is_plus('00000000-0000-0000-0000-000000000007') as not_plus_ok;

\echo '25. Agrā pieteikšanās skatās is_plus, nevis subscriptions (Martai ir tikai plus_until)'
insert into events (club_id, title, starts_at, seats, opens_at)
values ((select id from clubs where slug = 'vtdt-web'), 'Plus tests', now() + interval '5 days', 10, now() + interval '10 hours');
update profiles set plus_until = now() + interval '30 days' where username = 'marta';
select register_for_event((select id from events where title = 'Plus tests'), '00000000-0000-0000-0000-000000000006') = 'confirmed' as ok;

\echo '26. Bez Vaibo+ agrā pieteikšanās: jābūt kļūdai'
select register_for_event((select id from events where title = 'Plus tests'), '00000000-0000-0000-0000-000000000007');

\echo '27. create_gift_code divreiz ar vienu Stripe ID: viens kods, viens maksājums'
select create_gift_code('00000000-0000-0000-0000-000000000004', 3, 'pi_gift_001', 999)
     = create_gift_code('00000000-0000-0000-0000-000000000004', 3, 'pi_gift_001', 999) as same_code_ok;
select (select count(*) from gift_codes where stripe_payment_id = 'pi_gift_001') = 1
   and (select count(*) from payments where stripe_id = 'pi_gift_001') = 1 as ok;

\echo '28. redeem_gift: Edgars saņem 3 mēnešus Vaibo+'
select redeem_gift(lower((select code from gift_codes where stripe_payment_id = 'pi_gift_001')), '00000000-0000-0000-0000-000000000007')
       > now() + interval '89 days' as ok;
select is_plus('00000000-0000-0000-0000-000000000007') as ok;

\echo '29. To pašu kodu otrreiz: jābūt kļūdai'
select redeem_gift((select code from gift_codes where stripe_payment_id = 'pi_gift_001'), '00000000-0000-0000-0000-000000000003');

\echo '30. Vaibo+ balva bez Vaibo+: jābūt kļūdai'
update prizes set plus_only = true where title = 'Vaibo hūdijs';
select award_xp('00000000-0000-0000-0000-000000000003', 'admin', 2000);
select redeem_prize((select id from prizes where title = 'Vaibo hūdijs'), '00000000-0000-0000-0000-000000000003');

\echo '31. Vaibo+ balva ar plus_until (bez subscriptions rindas) der'
select award_xp('00000000-0000-0000-0000-000000000007', 'admin', 2000);
select redeem_prize((select id from prizes where title = 'Vaibo hūdijs'), '00000000-0000-0000-0000-000000000007') is not null as ok;

\echo '32. finish_onboarding: intereses, onboarded_at, uzlīme zibens'
select finish_onboarding('00000000-0000-0000-0000-000000000004', array['Python', 'web', ' python '])
       = (select id from stickers where slug = 'zibens') as ok;
select onboarded_at is not null and interests = array['python','web'] as ok from profiles where username = 'elza';
select exists (select 1 from user_stickers us join stickers s on s.id = us.sticker_id
               where us.user_id = '00000000-0000-0000-0000-000000000004' and s.slug = 'zibens') as ok;

\echo '33. review_ship: +50 XP un uzlīme ship-it'
insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-000000000004', 'Elzas bots', 'https://github.com/elza/bots');
select review_ship((select id from ships where title = 'Elzas bots'), '00000000-0000-0000-0000-000000000001', true);
select (select status from ships where title = 'Elzas bots') = 'approved'
   and (select sum(amount) from xp_events where user_id = '00000000-0000-0000-0000-000000000004' and source = 'ship') = 50
   and exists (select 1 from user_stickers us join stickers s on s.id = us.sticker_id
               where us.user_id = '00000000-0000-0000-0000-000000000004' and s.slug = 'ship-it') as ok;

\echo '34. Sērija 3 dienas: uzlīme kafija'
insert into daily_quests (quest_date, title, tip) values
(current_date - 2, 'Aizvakardienas uzdevums', 'padoms'),
(current_date - 1, 'Vakardienas uzdevums', 'padoms');
select complete_quest((select id from daily_quests where quest_date = current_date - 2), '00000000-0000-0000-0000-000000000006');
select complete_quest((select id from daily_quests where quest_date = current_date - 1), '00000000-0000-0000-0000-000000000006');
select complete_quest((select id from daily_quests where quest_date = current_date), '00000000-0000-0000-0000-000000000006') = 3 as streak_ok;
select exists (select 1 from user_stickers us join stickers s on s.id = us.sticker_id
               where us.user_id = '00000000-0000-0000-0000-000000000006' and s.slug = 'kafija') as ok;

\echo '35. delete_demo_data dzēš tikai demo rindas'
insert into profiles (id, username, is_demo) values ('00000000-0000-0000-0000-000000000099', 'demo-lietotajs', true);
insert into clubs (slug, name, is_demo) values ('demo-grupa', 'Demo grupa', true);
insert into posts (club_id, author_id, title, body, is_demo)
values ((select id from clubs where slug = 'demo-grupa'), '00000000-0000-0000-0000-000000000099', 'Demo tēma', 'x', true),
       ((select id from clubs where slug = 'vtdt-web'), '00000000-0000-0000-0000-000000000002', 'Demo tēma 2', 'x', true);
insert into messages (channel_id, author_id, body, is_demo)
values ((select id from channels where slug = 'cats' and club_id = (select id from clubs where slug = 'demo-grupa')),
        '00000000-0000-0000-0000-000000000099', 'demo', true);
create temp table demo_before as
select (select count(*) from profiles where not is_demo) as profiles,
       (select count(*) from clubs where not is_demo) as clubs,
       (select count(*) from posts where not is_demo) as posts,
       (select count(*) from messages where not is_demo) as messages;
select (delete_demo_data() ->> 'posts')::int = 2 as ok;
select (select count(*) from profiles where is_demo) + (select count(*) from clubs where is_demo)
     + (select count(*) from posts where is_demo) + (select count(*) from messages where is_demo) = 0 as demo_gone_ok;
select b.profiles = (select count(*) from profiles) and b.clubs = (select count(*) from clubs)
   and b.posts = (select count(*) from posts) and b.messages = (select count(*) from messages) as real_kept_ok
from demo_before b;

\echo '36. visibility = hidden: jābūt kļūdai'
insert into clubs (slug, name, visibility) values ('slepena', 'Slepena', 'hidden');

\echo '37. level_for(0) = 1, level_for(200) = 3'
select level_for(0) = 1 and level_for(200) = 3 as ok;

\echo '38. Ziņojums par čata ziņu ir atļauts, nezināms tips: jābūt kļūdai'
insert into reports (reporter_id, target_type, target_id, reason)
values ('00000000-0000-0000-0000-000000000002', 'message', gen_random_uuid(), 'Apvainojums');
select count(*) = 1 as ok from reports where target_type = 'message';
insert into reports (reporter_id, target_type, target_id, reason)
values ('00000000-0000-0000-0000-000000000002', 'event', gen_random_uuid(), 'x');

\echo '39. Vaibo+ vāka krāsa lietotāja pieprasījumā bez Plus: jābūt kļūdai'
select not is_plus('00000000-0000-0000-0000-000000000003') as janis_not_plus_ok;
begin;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000003"}';
update profiles set cover_bg = 'plume' where id = '00000000-0000-0000-0000-000000000003';
rollback;

\echo '40. Vaibo+ vāka krāsa: Plus lietotājam un servisa skriptam atļauta'
begin;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000005"}';
update profiles set cover_bg = 'plume' where id = '00000000-0000-0000-0000-000000000005';
select cover_bg = 'plume' as plus_ok from profiles where id = '00000000-0000-0000-0000-000000000005';
rollback;
update profiles set cover_bg = 'oglis' where id = '00000000-0000-0000-0000-000000000003';
select cover_bg = 'oglis' as service_ok from profiles where id = '00000000-0000-0000-0000-000000000003';
update profiles set cover_bg = 'nakts' where id = '00000000-0000-0000-0000-000000000003';

\echo '41. Projekta demo saite javascript: jābūt kļūdai'
insert into ships (user_id, title, repo_url, demo_url)
values ('00000000-0000-0000-0000-000000000003', 'Slikta saite', 'https://github.com/x/y', 'javascript:alert(1)');

\echo '42. public_channels: publiskās grupas kanāli ir skatā, privātās nav'
begin;
insert into clubs (slug, name, visibility) values ('slepena-2', 'Slepena', 'private');
insert into channels (club_id, kind, slug, name) values ((select id from clubs where slug = 'slepena-2'), 'chat', 'cats-x', 'čats');
select count(*) > 0 as public_ok from public_channels where club_id = (select id from clubs where slug = 'vtdt-web');
select count(*) = 0 as private_hidden_ok from public_channels where club_id = (select id from clubs where slug = 'slepena-2');
rollback;

-- Jauns lietotājs no nodrošinātāja (migrācija v7). Lokāli auth shēmas nav, tāpēc auth.users ir makets.
begin;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key, email text, raw_user_meta_data jsonb, raw_app_meta_data jsonb);
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

\echo '43. GitHub: segvārds no user_name, aizņemts vārds dabū piedēkli, avatārs no avatar_url'
insert into auth.users values ('00000000-0000-0000-0000-0000000000a1', 'a@example.com',
  '{"user_name":"Adrians","avatar_url":"https://avatars.githubusercontent.com/u/1"}', '{"provider":"github"}');
select username ~ '^adrians-[0-9a-f]{4}$' and avatar_url = 'https://avatars.githubusercontent.com/u/1' as github_ok
from profiles where id = '00000000-0000-0000-0000-0000000000a1';

\echo '44. Discord: diskriminators #0 noņemts, garumzīmes pārveidotas, discord_id saglabāts'
insert into auth.users values ('00000000-0000-0000-0000-0000000000a2', 'k@example.com',
  '{"name":"Kaķītis#0","full_name":"Kaķītis","provider_id":"998877"}', '{"provider":"discord"}');
select username = 'kakitis' and discord_id = '998877' as discord_ok
from profiles where id = '00000000-0000-0000-0000-0000000000a2';

\echo '45. Google: tikai pirmais vārds, uzvārds netiek publiskots, avatārs no picture'
insert into auth.users values ('00000000-0000-0000-0000-0000000000a3', 'janis.berzins@example.com',
  '{"full_name":"Jānis Bērziņš","picture":"https://lh3.googleusercontent.com/a/x"}', '{"provider":"google"}');
select username ~ '^janis-[0-9a-f]{4}$' and username not like '%berzin%'
       and avatar_url = 'https://lh3.googleusercontent.com/a/x' as google_ok
from profiles where id = '00000000-0000-0000-0000-0000000000a3';

\echo '46. Otrs konts ar to pašu Discord ID: profils izveidots, discord_id tukšs'
insert into auth.users values ('00000000-0000-0000-0000-0000000000a4', 'k2@example.com',
  '{"name":"citskakis#0","provider_id":"998877"}', '{"provider":"discord"}');
select username = 'citskakis' and discord_id is null as dup_discord_ok
from profiles where id = '00000000-0000-0000-0000-0000000000a4';

\echo '47. Vārds tikai no emoji un bez e-pasta: segvārds vaibo-xxxxxx'
insert into auth.users values ('00000000-0000-0000-0000-0000000000a5', null,
  '{"full_name":"🦊🦊"}', '{"provider":"google"}');
select username = 'vaibo-000000' as fallback_ok
from profiles where id = '00000000-0000-0000-0000-0000000000a5';

\echo '48. HTML segvārdā: paliek tikai atļautās zīmes'
insert into auth.users values ('00000000-0000-0000-0000-0000000000a6', null,
  '{"user_name":"<script>alert(1)</script>"}', '{"provider":"github"}');
select username ~ '^[a-z0-9_.-]{2,32}$' and username not like '%<%' as html_ok
from profiles where id = '00000000-0000-0000-0000-0000000000a6';
\echo '49. Tikai e-pasts: segvārdā nav e-pasta daļas (vards.uzvards)'
insert into auth.users values ('00000000-0000-0000-0000-0000000000a7', 'liga.ozola@example.com', '{}', '{"provider":"email"}');
select username ~ '^vaibo-000000(-[0-9a-f]{4})?$' and username not like '%ozola%' as email_private_ok
from profiles where id = '00000000-0000-0000-0000-0000000000a7';

\echo '50. Discord bez name ar pilnu vārdu: tikai pirmais vārds'
insert into auth.users values ('00000000-0000-0000-0000-0000000000a8', null,
  '{"full_name":"Līga Ozola","provider_id":"112233"}', '{"provider":"discord"}');
select username = 'liga' and discord_id = '112233' as discord_first_name_ok
from profiles where id = '00000000-0000-0000-0000-0000000000a8';
rollback;

\echo '51. vaibo_date: 22:30 UTC ziemā ir nākamā diena Rīgā, 21:30 UTC vasarā arī'
select vaibo_date('2026-12-07 22:30:00+00') = '2026-12-08'
   and vaibo_date('2026-12-07 21:59:00+00') = '2026-12-07'
   and vaibo_date('2026-06-30 21:30:00+00') = '2026-07-01' as riga_date_ok;

\echo '52. vaibo_today nemainās līdzi sesijas laika joslai'
begin;
set local timezone = 'UTC';
select vaibo_today() = (now() at time zone 'Europe/Riga')::date as utc_session_ok;
set local timezone = 'America/Los_Angeles';
select vaibo_today() = (now() at time zone 'Europe/Riga')::date as la_session_ok;
rollback;

\echo '53. Rītdienas uzdevums: jābūt kļūdai'
insert into daily_quests (quest_date, title, tip) values (vaibo_today() + 1, 'Rītdienas uzdevums', 'padoms');
select complete_quest((select id from daily_quests where title = 'Rītdienas uzdevums'), '00000000-0000-0000-0000-000000000007');
select not exists (select 1 from quest_completions q join daily_quests d on d.id = q.quest_id
                   where d.title = 'Rītdienas uzdevums') as future_blocked_ok;

\echo '54. Vecs uzdevums pēc šodienas nenomet sēriju (marta: sērija 3 no 34. testa)'
insert into daily_quests (quest_date, title, tip) values (vaibo_today() - 5, 'Sens uzdevums', 'padoms');
select complete_quest((select id from daily_quests where title = 'Sens uzdevums'), '00000000-0000-0000-0000-000000000006') = 3 as old_quest_streak_ok;
select last_quest_date = current_date as last_date_kept_ok from profiles where id = '00000000-0000-0000-0000-000000000006';

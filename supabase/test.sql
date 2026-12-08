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
insert into posts (club_id, author_id, title, body, tags)
values ((select id from clubs where slug = 'vtdt-web'), '00000000-0000-0000-0000-000000000002', 'Pirmā tēma', 'Sveiki visiem forumā', '{jautājums}');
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
insert into posts (club_id, author_id, title, body, tags, is_demo)
values ((select id from clubs where slug = 'demo-grupa'), '00000000-0000-0000-0000-000000000099', 'Demo tēma', 'Demo tēmas teksts', '{pārējais}', true),
       ((select id from clubs where slug = 'vtdt-web'), '00000000-0000-0000-0000-000000000002', 'Demo tēma 2', 'Demo tēmas teksts', '{pārējais}', true);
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
values ('00000000-0000-0000-0000-000000000002', 'event', gen_random_uuid(), 'Apvainojums');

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

-- ============================================================
-- v10 emoji reakcijas (supabase/migrations/20261208010000_v10_emoji_reactions_core.sql)
-- ============================================================
\echo '55. Emoji 🔥, 1️⃣, #️⃣, 👨‍👩‍👧 uz tēmas, ziņas un atbildes ir atļauti'
begin;
insert into comments (post_id, author_id, body)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000003', 'Emoji atbilde');
insert into emoji_reactions (post_id, user_id, emoji)
select (select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000002', e
from unnest(array['🔥', '1️⃣', '#️⃣', '👨‍👩‍👧']) e;
insert into emoji_reactions (message_id, user_id, emoji)
values ((select id from messages where body = 'ziņa 1'), '00000000-0000-0000-0000-000000000002', '🔥');
insert into emoji_reactions (comment_id, user_id, emoji)
values ((select id from comments where body = 'Emoji atbilde'), '00000000-0000-0000-0000-000000000002', '🔥');
select count(*) = 6 as valid_emoji_ok from emoji_reactions where user_id = '00000000-0000-0000-0000-000000000002';
rollback;

\echo '56. Emoji abc, <script>, tukšs, ar bidi U+202E un U+2066, 🔥 ar atstarpi: jābūt kļūdai (6 reizes)'
insert into emoji_reactions (post_id, user_id, emoji)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000002', 'abc');
insert into emoji_reactions (post_id, user_id, emoji)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000002', '<script>');
insert into emoji_reactions (post_id, user_id, emoji)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000002', '');
insert into emoji_reactions (post_id, user_id, emoji)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000002', '🔥' || U&'\202E');
insert into emoji_reactions (post_id, user_id, emoji)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000002', U&'\2066' || '🔥');
insert into emoji_reactions (post_id, user_id, emoji)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000002', '🔥 ');
select count(*) = 0 as invalid_emoji_rejected_ok from emoji_reactions;

\echo '57. Reakcija bez mērķa un ar diviem mērķiem: jābūt kļūdai (2 reizes)'
insert into emoji_reactions (user_id, emoji) values ('00000000-0000-0000-0000-000000000002', '🔥');
insert into emoji_reactions (message_id, post_id, user_id, emoji)
values ((select id from messages where body = 'ziņa 1'), (select id from posts where title = 'Pirmā tēma'),
        '00000000-0000-0000-0000-000000000002', '🔥');
select count(*) = 0 as one_target_ok from emoji_reactions;

\echo '58. Tā pati reakcija otrreiz (lietotājs, mērķis, emoji): jābūt kļūdai'
begin;
insert into emoji_reactions (post_id, user_id, emoji)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000002', '👀');
savepoint dup;
insert into emoji_reactions (post_id, user_id, emoji)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000002', '👀');
rollback to savepoint dup;
insert into emoji_reactions (post_id, user_id, emoji)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000003', '👀');
select count(*) = 2 as duplicate_blocked_ok from emoji_reactions where emoji = '👀';
rollback;

\echo '59. 20 dažādi emoji der, 21. jauns emoji: jābūt kļūdai, esošs emoji vēl der'
begin;
insert into emoji_reactions (post_id, user_id, emoji)
select (select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000004', chr(128512 + n)
from generate_series(0, 19) n;
savepoint cap;
insert into emoji_reactions (post_id, user_id, emoji)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000003', '🦊');
rollback to savepoint cap;
insert into emoji_reactions (post_id, user_id, emoji)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000003', chr(128512));
select count(distinct emoji) = 20 and count(*) = 21 as distinct_cap_ok
from emoji_reactions where post_id = (select id from posts where title = 'Pirmā tēma');
rollback;

\echo '60. 30 reakcijas minūtē der, 31.: jābūt kļūdai, demo rindas limitā neskaitās'
begin;
insert into emoji_reactions (message_id, user_id, emoji)
select m.id, '00000000-0000-0000-0000-000000000005', e
from messages m cross join unnest(array['🔥', '👍', '🎉']) e
where m.author_id = '00000000-0000-0000-0000-000000000003';
select count(*) = 30 as thirty_ok from emoji_reactions where user_id = '00000000-0000-0000-0000-000000000005';
savepoint rate;
insert into emoji_reactions (message_id, user_id, emoji)
values ((select id from messages where body = 'ziņa 1'), '00000000-0000-0000-0000-000000000005', '🚀');
rollback to savepoint rate;
insert into emoji_reactions (message_id, user_id, emoji, is_demo)
values ((select id from messages where body = 'ziņa 1'), '00000000-0000-0000-0000-000000000005', '🚀', true);
select count(*) = 31 and count(*) filter (where is_demo) = 1 as rate_limit_ok
from emoji_reactions where user_id = '00000000-0000-0000-0000-000000000005';
rollback;

\echo '61. Reakcija uz dzēstu ziņu: jābūt kļūdai'
begin;
update messages set deleted_at = now() where body = 'ziņa 2';
savepoint del;
insert into emoji_reactions (message_id, user_id, emoji)
values ((select id from messages where body = 'ziņa 2'), '00000000-0000-0000-0000-000000000002', '🔥');
rollback to savepoint del;
select count(*) = 0 as deleted_message_blocked_ok from emoji_reactions;
rollback;

\echo '62. Dzēšot ziņu, tēmu vai atbildi, tās reakcijas pazūd (kaskāde)'
begin;
insert into comments (post_id, author_id, body)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000003', 'Kaskādes atbilde');
insert into emoji_reactions (message_id, user_id, emoji)
values ((select id from messages where body = 'ziņa 3'), '00000000-0000-0000-0000-000000000002', '🔥');
insert into emoji_reactions (post_id, user_id, emoji)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000002', '🔥');
insert into emoji_reactions (comment_id, user_id, emoji)
values ((select id from comments where body = 'Kaskādes atbilde'), '00000000-0000-0000-0000-000000000002', '🔥');
select count(*) = 3 as before_ok from emoji_reactions;
delete from messages where body = 'ziņa 3';
select count(*) = 2 as message_cascade_ok from emoji_reactions;
delete from posts where title = 'Pirmā tēma';
select count(*) = 0 as post_and_comment_cascade_ok from emoji_reactions;
rollback;

\echo '63. emoji_reaction_club: ziņa, tēma un atbilde dod savu grupu'
begin;
insert into clubs (slug, name, visibility) values ('emoji-privata', 'Emoji privātā', 'private');
insert into posts (club_id, author_id, title, body, tags)
values ((select id from clubs where slug = 'emoji-privata'), '00000000-0000-0000-0000-000000000002', 'Privātā tēma', 'Tēmas teksts testam', '{pārējais}');
insert into comments (post_id, author_id, body)
values ((select id from posts where title = 'Privātā tēma'), '00000000-0000-0000-0000-000000000002', 'Privātā atbilde');
select emoji_reaction_club((select id from messages where body = 'ziņa 1'), null, null) = (select id from clubs where slug = 'vtdt-web')
   and emoji_reaction_club(null, (select id from posts where title = 'Pirmā tēma'), null) = (select id from clubs where slug = 'vtdt-web')
   and emoji_reaction_club(null, null, (select id from comments where body = 'Privātā atbilde')) = (select id from clubs where slug = 'emoji-privata')
   and emoji_reaction_club(null, (select id from posts where title = 'Privātā tēma'), null) = (select id from clubs where slug = 'emoji-privata')
   as reaction_club_ok;
rollback;

\echo '64. public_emoji_reactions: publiskās tēmas un atbildes skaits, bez ziņām, privātās grupas un user_id'
begin;
insert into clubs (slug, name, visibility) values ('emoji-privata-2', 'Emoji privātā 2', 'private');
insert into posts (club_id, author_id, title, body, tags)
values ((select id from clubs where slug = 'emoji-privata-2'), '00000000-0000-0000-0000-000000000002', 'Slepena tēma', 'Tēmas teksts testam', '{pārējais}');
insert into comments (post_id, author_id, body)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000003', 'Skata atbilde');
insert into emoji_reactions (post_id, user_id, emoji)
select (select id from posts where title = 'Pirmā tēma'), u::uuid, '🔥'
from unnest(array['00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003']) u;
insert into emoji_reactions (comment_id, user_id, emoji)
values ((select id from comments where body = 'Skata atbilde'), '00000000-0000-0000-0000-000000000002', '👍');
insert into emoji_reactions (message_id, user_id, emoji)
values ((select id from messages where body = 'ziņa 1'), '00000000-0000-0000-0000-000000000002', '🎉');
insert into emoji_reactions (post_id, user_id, emoji)
values ((select id from posts where title = 'Slepena tēma'), '00000000-0000-0000-0000-000000000002', '🙈');
select exists (select 1 from public_emoji_reactions where post_id = (select id from posts where title = 'Pirmā tēma') and emoji = '🔥' and n = 2)
   and exists (select 1 from public_emoji_reactions where comment_id = (select id from comments where body = 'Skata atbilde') and emoji = '👍' and n = 1)
   and not exists (select 1 from public_emoji_reactions where emoji in ('🎉', '🙈'))
   and (select count(*) from public_emoji_reactions) = 2 as public_view_ok;
select array_agg(column_name::text order by ordinal_position) = array['post_id', 'comment_id', 'emoji', 'n'] as view_columns_ok
from information_schema.columns where table_name = 'public_emoji_reactions';
rollback;

\echo '65. delete_demo_data dzēš demo emoji reakcijas, īstās paliek'
begin;
insert into emoji_reactions (post_id, user_id, emoji, is_demo)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000004', '🎉', true);
insert into emoji_reactions (post_id, user_id, emoji)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000004', '🔥');
select (delete_demo_data() ->> 'emoji_reactions')::int = 1 as demo_count_ok;
select count(*) = 1 and bool_and(not is_demo) as demo_emoji_gone_ok from emoji_reactions;
rollback;

-- ============================================================
-- v11 emoji drošība (supabase/migrations/20261208020000_v11_emoji_hardening_core.sql)
-- ============================================================
\echo '66. Katalogs atsaka ｆｕｃｋ, ЛОХ, U+200B, U+3164 un 🔥 ar 30 diakritiskajām zīmēm: visas 5 ar FK kļūdu 23503'
begin;
create temp table t66 (label text, state text) on commit drop;
do $$
declare
  v_post uuid := (select id from posts where title = 'Pirmā tēma');
  v_case record;
begin
  for v_case in
    select * from (values
      ('fullwidth', 'ｆｕｃｋ'),
      ('cyrillic', 'ЛОХ'),
      ('zero_width_space', U&'\200B'),
      ('hangul_filler', U&'\3164'),
      ('zalgo', '🔥' || repeat(U&'\0301', 30))) v(label, emoji)
  loop
    begin
      insert into emoji_reactions (post_id, user_id, emoji)
      values (v_post, '00000000-0000-0000-0000-000000000002', v_case.emoji);
      insert into t66 values (v_case.label, 'inserted');
    exception when others then
      insert into t66 values (v_case.label, sqlstate);
    end;
  end loop;
end $$;
select count(*) = 5 and bool_and(state = '23503') as catalog_rejects_ok from t66;
select count(*) = 0 as nothing_inserted_ok from emoji_reactions;
rollback;

\echo '67. Katalogs: 1811 emoji, visas iztur v10 CHECK, 🔥 un ❤️ der'
begin;
select count(*) = 1811 as catalog_size_ok from emoji_catalog;
create temp table t67 (like emoji_reactions including defaults including constraints) on commit drop;
insert into t67 (post_id, user_id, emoji)
select gen_random_uuid(), '00000000-0000-0000-0000-000000000002', emoji from emoji_catalog;
select count(*) = 1811 as catalog_passes_check_ok from t67;
insert into emoji_reactions (post_id, user_id, emoji)
select (select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000002', e
from unnest(array['🔥', '❤️']) e;
select count(*) = 2 as catalog_accepts_ok from emoji_reactions where user_id = '00000000-0000-0000-0000-000000000002';
rollback;

\echo '68. Pievieno un noņem 31 reizi minūtē: 31. pievienošana atteikta, žurnālā 30 rindas'
begin;
create temp table t68 (attempt integer, msg text) on commit drop;
do $$
declare
  v_post uuid := (select id from posts where title = 'Pirmā tēma');
begin
  for i in 1..31 loop
    begin
      insert into emoji_reactions (post_id, user_id, emoji) values (v_post, '00000000-0000-0000-0000-000000000006', '🔥');
      delete from emoji_reactions where post_id = v_post and user_id = '00000000-0000-0000-0000-000000000006';
    exception when others then
      insert into t68 values (i, sqlerrm);
      exit;
    end;
  end loop;
end $$;
select count(*) = 1 and bool_and(attempt = 31 and msg = 'Pārāk ātri. Pagaidi minūti.') as add_remove_loop_ok from t68;
select count(*) = 30 as log_rows_ok from emoji_reaction_log where user_id = '00000000-0000-0000-0000-000000000006';
select count(*) = 0 as no_reaction_left_ok from emoji_reactions where user_id = '00000000-0000-0000-0000-000000000006';
rollback;

\echo '69. Žurnāls: rindas vecākas par 10 min izdzēstas, 9 min vecas paliek un limitā neskaitās, demo neieraksta'
begin;
insert into emoji_reaction_log (user_id, at)
select '00000000-0000-0000-0000-000000000007', now() - interval '11 minutes' from generate_series(1, 40);
insert into emoji_reaction_log (user_id, at)
select '00000000-0000-0000-0000-000000000007', now() - interval '9 minutes' from generate_series(1, 40);
insert into emoji_reaction_log (user_id, at) values ('00000000-0000-0000-0000-000000000004', now() - interval '11 minutes');
insert into emoji_reactions (post_id, user_id, emoji)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000007', '🔥');
insert into emoji_reactions (post_id, user_id, emoji, is_demo)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000003', '🔥', true);
select count(*) = 41 and count(*) filter (where at < now() - interval '10 minutes') = 0 as old_log_pruned_ok
from emoji_reaction_log where user_id = '00000000-0000-0000-0000-000000000007';
select count(*) = 1 as other_user_log_kept_ok from emoji_reaction_log where user_id = '00000000-0000-0000-0000-000000000004';
select count(*) = 0 as demo_not_logged_ok from emoji_reaction_log where user_id = '00000000-0000-0000-0000-000000000003';
rollback;

\echo '70. emoji_reaction_log un emoji_catalog: RLS ieslēgts, žurnālam 0 politiku'
select bool_and(relrowsecurity) and count(*) = 2 as rls_enabled_ok
from pg_class where relname in ('emoji_reaction_log', 'emoji_catalog') and relnamespace = 'public'::regnamespace;
select count(*) = 0 as log_no_policies_ok from pg_policies where tablename = 'emoji_reaction_log';

\echo '71. Kļūdu secība: ne-biedrs saņem RLS atteikumu 42501 pirms ziņas par dzēstu ziņu, 20 emoji vai ātruma limitu'
-- Lokāli nav auth.uid() un is_member, tāpēc politika "with check (false)" atveido ne-biedru.
-- Īsto politiku (is_member caur emoji_reaction_club) pārbauda npm run db:attack.
begin;
create role vaibo_test_outsider;
grant insert (message_id, post_id, comment_id, user_id, emoji) on emoji_reactions to vaibo_test_outsider;
alter table emoji_reactions enable row level security;
create policy test_outsider_insert on emoji_reactions for insert to vaibo_test_outsider with check (false);
update messages set deleted_at = now() where body = 'ziņa 2';
insert into emoji_reactions (post_id, user_id, emoji)
select (select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000004', chr(128512 + n)
from generate_series(0, 19) n;
insert into emoji_reaction_log (user_id) select '00000000-0000-0000-0000-000000000005' from generate_series(1, 30);
create table test71_cases (label text, message_id uuid, post_id uuid, user_id uuid, emoji text);
insert into test71_cases values
  ('deleted_message', (select id from messages where body = 'ziņa 2'), null, '00000000-0000-0000-0000-000000000002', '🔥'),
  ('twenty_distinct', null, (select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000003', '🦊'),
  ('rate_limited', (select id from messages where body = 'ziņa 1'), null, '00000000-0000-0000-0000-000000000005', '🔥');
create table test71_results (label text, state text, msg text);
grant select on test71_cases to vaibo_test_outsider;
grant insert on test71_results to vaibo_test_outsider;
set local role vaibo_test_outsider;
do $$
declare
  v_case record;
begin
  for v_case in select * from test71_cases loop
    begin
      insert into emoji_reactions (message_id, post_id, user_id, emoji)
      values (v_case.message_id, v_case.post_id, v_case.user_id, v_case.emoji);
      insert into test71_results values (v_case.label, 'inserted', null);
    exception when others then
      insert into test71_results values (v_case.label, sqlstate, sqlerrm);
    end;
  end loop;
end $$;
reset role;
select count(*) = 3 and bool_and(state = '42501') as rls_before_trigger_ok from test71_results;
select count(*) = 0 as no_trigger_text_ok from test71_results
where msg ~ 'Dzēstai|20 dažād|Pārāk ātri';
rollback;

-- ============================================================
-- v12 GIF (supabase/migrations/20261208030000_v12_gifs_core.sql)
-- ============================================================
\echo '72. giphy_gifs atsaka id ../x, a b, <script>, 4 zīmes un rating r: visas 5 ar CHECK kļūdu 23514'
begin;
create temp table t72 (label text, id text, rating text, state text);
insert into t72 (label, id, rating) values
  ('dots', '../x', 'g'), ('space', 'a b', 'g'), ('script', '<script>', 'g'),
  ('short', 'abcd', 'g'), ('rating_r', 'abcde12345', 'r');
do $$
declare
  v_case record;
begin
  for v_case in select * from t72 loop
    begin
      insert into giphy_gifs (id, width, height, rating) values (v_case.id, 200, 150, v_case.rating);
      update t72 set state = 'inserted' where label = v_case.label;
    exception when others then
      update t72 set state = sqlstate where label = v_case.label;
    end;
  end loop;
end $$;
select count(*) = 5 and bool_and(state = '23514') as gif_checks_ok from t72;
select count(*) = 0 as no_bad_gif_rows_ok from giphy_gifs;
rollback;

\echo '73. Ziņa ar gif_id, kura nav giphy_gifs: FK kļūda 23503'
begin;
create temp table t73 (state text);
do $$
begin
  insert into messages (channel_id, author_id, gif_id)
  values ((select id from channels where slug = 'cats' and club_id = (select id from clubs where slug = 'vtdt-web')),
          '00000000-0000-0000-0000-000000000006', 'nepārbaudīts1');
  insert into t73 values ('inserted');
exception when others then
  insert into t73 values (sqlstate);
end $$;
select count(*) = 1 and bool_and(state = '23503') as unvetted_gif_rejected_ok from t73;
rollback;

\echo '74. Ziņa tikai ar GIF der, ziņa bez teksta, uzlīmes un GIF: CHECK kļūda 23514'
begin;
insert into giphy_gifs (id, title, width, height, rating) values ('testGif0001', 'Kaķis', 200, 150, 'g');
insert into messages (channel_id, author_id, body, gif_id)
values ((select id from channels where slug = 'cats' and club_id = (select id from clubs where slug = 'vtdt-web')),
        '00000000-0000-0000-0000-000000000006', null, 'testGif0001');
select count(*) = 1 as gif_only_message_ok from messages where gif_id = 'testGif0001' and body is null;
create temp table t74 (state text, constraint_name text);
do $$
declare
  v_constraint text;
begin
  insert into messages (channel_id, author_id, body)
  values ((select id from channels where slug = 'cats' and club_id = (select id from clubs where slug = 'vtdt-web')),
          '00000000-0000-0000-0000-000000000006', '   ');
  insert into t74 values ('inserted', null);
exception when others then
  get stacked diagnostics v_constraint = constraint_name;
  insert into t74 values (sqlstate, v_constraint);
end $$;
select count(*) = 1 and bool_and(state = '23514' and constraint_name = 'messages_has_content') as empty_message_rejected_ok from t74;
rollback;

\echo '75. Ziņas gif_id maiņu atsaka trigeris guard_message_update'
begin;
insert into giphy_gifs (id, width, height, rating) values ('testGif0001', 200, 150, 'g'), ('testGif0002', 200, 150, 'pg');
insert into messages (channel_id, author_id, body, gif_id)
values ((select id from channels where slug = 'cats' and club_id = (select id from clubs where slug = 'vtdt-web')),
        '00000000-0000-0000-0000-000000000006', 'ar gif', 'testGif0001');
create temp table t75 (label text, msg text);
do $$
begin
  begin
    update messages set gif_id = 'testGif0002' where body = 'ar gif';
    insert into t75 values ('change', 'updated');
  exception when others then
    insert into t75 values ('change', sqlerrm);
  end;
  begin
    update messages set gif_id = null where body = 'ar gif';
    insert into t75 values ('remove', 'updated');
  exception when others then
    insert into t75 values ('remove', sqlerrm);
  end;
end $$;
select count(*) = 2 and bool_and(msg = 'Ziņai var mainīt tikai tekstu vai to dzēst') as gif_change_blocked_ok from t75;
select gif_id = 'testGif0001' as gif_unchanged_ok from messages where body = 'ar gif';
rollback;

\echo '76. Atbilde ar tukšu tekstu un GIF der, atbilde ar atstarpēm bez GIF: CHECK kļūda 23514'
begin;
insert into giphy_gifs (id, width, height, rating) values ('testGif0001', 200, 150, 'g');
insert into comments (post_id, author_id, body, gif_id)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000006', '', 'testGif0001');
select count(*) = 1 as gif_only_comment_ok from comments where gif_id = 'testGif0001' and body = '';
create temp table t76 (state text, constraint_name text);
do $$
declare
  v_constraint text;
begin
  insert into comments (post_id, author_id, body)
  values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000006', '  ');
  insert into t76 values ('inserted', null);
exception when others then
  get stacked diagnostics v_constraint = constraint_name;
  insert into t76 values (sqlstate, v_constraint);
end $$;
select count(*) = 1 and bool_and(state = '23514' and constraint_name = 'comments_has_content') as blank_comment_rejected_ok from t76;
rollback;

\echo '77. giphy_gifs: RLS ieslēgts, nav insert/update/delete politiku, tikai select'
-- Lokāli rls failu nepalaiž, tāpēc politikas pārbauda tikai, ja tās ir (Supabase). Lokāli: 0 politiku.
select relrowsecurity as gif_rls_enabled_ok from pg_class where relname = 'giphy_gifs' and relnamespace = 'public'::regnamespace;
select count(*) filter (where cmd <> 'SELECT') = 0 as gif_no_write_policies_ok from pg_policies where tablename = 'giphy_gifs';

-- ============================================================
-- v13: ļauni ievaddati un ātruma limiti (cikls 6). pg_temp.try_sql atgriež 'ok' vai SQLSTATE.
-- ============================================================
create or replace function pg_temp.try_sql(p_sql text) returns text
language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate;
end $$;

\echo '78. vaibo_text_ok: 10 000 zīmes, tikai atstarpes, U+200B, U+202E, U+3164, rindas beigas vienas rindas laukā: false; HTML, garumzīmes, emoji ar ZWJ: true'
select not vaibo_text_ok(repeat('a', 10000), 3, 40) as long_rejected_ok,
       not vaibo_text_ok('     ', 3, 40) as spaces_rejected_ok,
       not vaibo_text_ok(U&'\200B\200B\200B\200B', 3, 40) as zero_width_rejected_ok,
       not vaibo_text_ok(U&'abc\202Edef', 3, 40) as rtl_override_rejected_ok,
       not vaibo_text_ok(U&'\3164\3164\3164', 3, 40) as hangul_filler_rejected_ok,
       not vaibo_text_ok(U&'\00A0\2800\00A0', 1, 40) as braille_blank_rejected_ok,
       not vaibo_text_ok(E'divas\nrindas', 3, 40) as newline_single_rejected_ok,
       vaibo_text_ok(E'divas\nrindas', 3, 40, true) as newline_multi_ok,
       not vaibo_text_ok(E'zvans\x07', 3, 40, true) as bell_rejected_ok,
       vaibo_text_ok('<script>alert(1)</script>', 3, 40) as html_is_text_ok,
       vaibo_text_ok('Ķēķis ar garumzīmēm', 3, 40) as latvian_ok,
       vaibo_text_ok(U&'\+01F468\200D\+01F469\200D\+01F467 ģimene', 3, 40) as zwj_emoji_ok,
       vaibo_text_ok(repeat('🔥', 40), 3, 40) and not vaibo_text_ok(repeat('🔥', 50), 3, 40) as emoji_count_ok;

\echo '79. Segvārds ar HTML, atstarpi, U+202E, lielajiem burtiem, 33 zīmēm: CHECK kļūda 23514 (5 reizes)'
select array_agg(pg_temp.try_sql(format('update profiles set username = %L where id = %L', v, '00000000-0000-0000-0000-000000000003')))
       = array['23514','23514','23514','23514','23514'] as bad_usernames_rejected_ok
from unnest(array['<script>', 'janis b', U&'janis\202E', 'JANIS', repeat('j', 33)]) as v;
select pg_temp.try_sql($$update profiles set username = 'janis_2.0-x' where id = '00000000-0000-0000-0000-000000000003'$$) = 'ok' as good_username_ok;
update profiles set username = 'janis' where id = '00000000-0000-0000-0000-000000000003';

\echo '80. Avatārs javascript:, data:, http, https ar atstarpi: CHECK kļūda 23514 (4 reizes), https der'
select array_agg(pg_temp.try_sql(format('update profiles set avatar_url = %L where id = %L', v, '00000000-0000-0000-0000-000000000003')))
       = array['23514','23514','23514','23514'] as bad_avatars_rejected_ok
from unnest(array['javascript:alert(1)', 'data:image/svg+xml,<svg onload=alert(1)>', 'http://x.lv/a.png', 'https://x.lv/a b.png']) as v;
select pg_temp.try_sql($$update profiles set avatar_url = 'https://avatars.githubusercontent.com/u/1' where id = '00000000-0000-0000-0000-000000000003'$$) = 'ok' as good_avatar_ok;
update profiles set avatar_url = null where id = '00000000-0000-0000-0000-000000000003';

\echo '81. Profila apraksts 161 zīme un ar U+202E: CHECK kļūda 23514 (2 reizes)'
select pg_temp.try_sql(format('update profiles set bio = %L where id = %L', repeat('a', 161), '00000000-0000-0000-0000-000000000003')) = '23514'
   and pg_temp.try_sql(format('update profiles set bio = %L where id = %L', U&'sveiki \202Eiknievs', '00000000-0000-0000-0000-000000000003')) = '23514'
   as bad_bio_rejected_ok;

\echo '82. Grupa: nosaukums tikai atstarpes, U+200B, 10 000 zīmes, 50 emoji, ar U+202E, apraksts 201 zīme: CHECK kļūda 23514 (6 reizes)'
begin;
select array_agg(pg_temp.try_sql(format('insert into clubs (slug, name, description) values (%L, %L, %L)', 'ljauna-' || n, v.name, v.descr)) order by n)
       = array['23514','23514','23514','23514','23514','23514'] as bad_clubs_rejected_ok
from (values (1, '     ', null), (2, U&'\200B\200B\200B', null), (3, repeat('a', 10000), null),
             (4, repeat('🔥', 50), null), (5, U&'grupa\202Etxt', null), (6, 'Laba grupa', repeat('a', 201)))
     as v(n, name, descr);
select pg_temp.try_sql($$insert into clubs (slug, name, description) values ('ljauna-ok', '<b>Grupa</b> 🔥', 'Apraksts')$$) = 'ok' as html_club_name_stored_as_text_ok;
rollback;

\echo '83. Kanāla nosaukums ar U+202E un tukšs: CHECK kļūda 23514 (2 reizes)'
select pg_temp.try_sql(format('insert into channels (club_id, kind, slug, name) values ((select id from clubs where slug = %L), %L, %L, %L)', 'vtdt-web', 'chat', 'ljauns-1', U&'\202Ečats'))= '23514'
   and pg_temp.try_sql(format('insert into channels (club_id, kind, slug, name) values ((select id from clubs where slug = %L), %L, %L, %L)', 'vtdt-web', 'chat', 'ljauns-2', '   ')) = '23514'
   as bad_channels_rejected_ok;

\echo '84. Tēma: virsraksts U+200B, teksts 9 zīmes, teksts 5001 zīme, svešas birkas, 4 birkas, 0 birku: CHECK kļūda 23514 (6 reizes)'
create temp table t84 (n integer, title text, body text, tags text[]);
insert into t84 values
  (1, U&'\200B\200B\200B\200B', 'Pietiekami garš teksts', '{jautājums}'),
  (2, 'Labs virsraksts', '123456789', '{jautājums}'),
  (3, 'Labs virsraksts', repeat('a', 5001), '{jautājums}'),
  (4, 'Labs virsraksts', 'Pietiekami garš teksts', '{"<script>"}'),
  (5, 'Labs virsraksts', 'Pietiekami garš teksts', '{jautājums,palīdzība,projekts,resursi}'),
  (6, 'Labs virsraksts', 'Pietiekami garš teksts', '{}');
select array_agg(pg_temp.try_sql(format(
         'insert into posts (club_id, author_id, title, body, tags) values ((select id from clubs where slug = %L), %L, %L, %L, %L)',
         'vtdt-web', '00000000-0000-0000-0000-000000000002', title, body, tags)) order by n)
       = array['23514','23514','23514','23514','23514','23514'] as bad_posts_rejected_ok
from t84;
select pg_temp.try_sql($$update posts set tags = '{nav-tada}' where title = 'Pirmā tēma'$$) = '23514' as bad_tag_update_rejected_ok;

\echo '85. Atbilde 3001 zīme un ar U+202E: CHECK kļūda 23514 (2 reizes)'
select pg_temp.try_sql(format('insert into comments (post_id, author_id, body) values ((select id from posts where title = %L), %L, %L)',
         'Pirmā tēma', '00000000-0000-0000-0000-000000000002', repeat('a', 3001))) = '23514'
   and pg_temp.try_sql(format('insert into comments (post_id, author_id, body) values ((select id from posts where title = %L), %L, %L)',
         'Pirmā tēma', '00000000-0000-0000-0000-000000000002', U&'labi \202Eslikti')) = '23514'
   as bad_comments_rejected_ok;

\echo '86. Pasākums: virsraksts 101 zīme, vieta tikai U+200B, 501 vieta, apraksts ar zvana zīmi: CHECK kļūda 23514 (4 reizes)'
create temp table t86 (n integer, title text, location text, seats integer, description text);
insert into t86 values
  (1, repeat('a', 101), 'Rīga', 5, null),
  (2, 'Labs pasākums', U&'\200B\200B', 5, null),
  (3, 'Labs pasākums', 'Rīga', 501, null),
  (4, 'Labs pasākums', 'Rīga', 5, E'apraksts\x07');
select array_agg(pg_temp.try_sql(format(
         'insert into events (club_id, title, location, seats, description, starts_at) values ((select id from clubs where slug = %L), %L, %L, %s, %L, now() + interval %L)',
         'vtdt-web', title, location, seats, description, '7 days')) order by n)
       = array['23514','23514','23514','23514'] as bad_events_rejected_ok
from t86;

\echo '87. Projekts: repo bez repozitorija, ar pēdiņām, javascript:, demo data:, demo ar atstarpi, demo 301 zīme, nosaukums U+202E: CHECK kļūda 23514 (7 reizes)'
create temp table t87 (n integer, title text, repo text, demo text);
insert into t87 values
  (1, 'Labs projekts', 'https://github.com/elza', null),
  (2, 'Labs projekts', 'https://github.com/elza/x"><script>', null),
  (3, 'Labs projekts', 'javascript:alert(1)//https://github.com/a/b', null),
  (4, 'Labs projekts', 'https://github.com/elza/bots', 'data:text/html,<script>alert(1)</script>'),
  (5, 'Labs projekts', 'https://github.com/elza/bots', 'https://x.lv/a b'),
  (6, 'Labs projekts', 'https://github.com/elza/bots', 'https://x.lv/' || repeat('a', 290)),
  (7, U&'proj\202Ekets', 'https://github.com/elza/bots', null);
select array_agg(pg_temp.try_sql(format(
         'insert into ships (user_id, title, repo_url, demo_url) values (%L, %L, %L, %L)',
         '00000000-0000-0000-0000-000000000004', title, repo, demo)) order by n)
       = array['23514','23514','23514','23514','23514','23514','23514'] as bad_ships_rejected_ok
from t87;

\echo '88. Ziņojums: tikai atstarpes, 501 zīme, ar U+202E: CHECK kļūda 23514 (3 reizes)'
select array_agg(pg_temp.try_sql(format(
         'insert into reports (reporter_id, target_type, target_id, reason) values (%L, %L, gen_random_uuid(), %L)',
         '00000000-0000-0000-0000-000000000004', 'profile', v)))
       = array['23514','23514','23514'] as bad_reasons_rejected_ok
from unnest(array['      ', repeat('a', 501), U&'ziņa \202Eotkas']) as v;

\echo '89. Ziņojumu limits: lietotājs 10 stundā, 11. kļūda P0001; servisa skripts bez limita'
begin;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000006"}';
insert into reports (reporter_id, target_type, target_id, reason)
select '00000000-0000-0000-0000-000000000006', 'profile', gen_random_uuid(), 'Ziņojums ' || g from generate_series(1, 10) g;
select pg_temp.try_sql($$insert into reports (reporter_id, target_type, target_id, reason)
                         values ('00000000-0000-0000-0000-000000000006', 'profile', gen_random_uuid(), 'Vienpadsmitais')$$) = 'P0001'
       as eleventh_report_blocked_ok;
set local request.jwt.claims = '';
select pg_temp.try_sql($$insert into reports (reporter_id, target_type, target_id, reason)
                         values ('00000000-0000-0000-0000-000000000006', 'profile', gen_random_uuid(), 'Serviss')$$) = 'ok'
       as service_report_ok;
rollback;

\echo '90. Grupu limits: lietotājs 5 dienā, 6. kļūda P0001; servisa skripts bez limita'
begin;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000006"}';
insert into clubs (slug, name, created_by)
select 'limits-' || g, 'Limita grupa ' || g, '00000000-0000-0000-0000-000000000006' from generate_series(1, 5) g;
select pg_temp.try_sql($$insert into clubs (slug, name, created_by)
                         values ('limits-6', 'Limita grupa 6', '00000000-0000-0000-0000-000000000006')$$) = 'P0001'
       as sixth_club_blocked_ok;
set local request.jwt.claims = '';
select pg_temp.try_sql($$insert into clubs (slug, name, created_by)
                         values ('limits-7', 'Limita grupa 7', '00000000-0000-0000-0000-000000000006')$$) = 'ok'
       as service_club_ok;
rollback;

\echo '91. Ziņojuma created_at no lietotāja pieprasījuma: trigeris ieliek now()'
begin;
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000007"}';
insert into reports (reporter_id, target_type, target_id, reason, created_at)
values ('00000000-0000-0000-0000-000000000007', 'profile', gen_random_uuid(), 'Vecs datums', '2000-01-01');
select created_at > now() - interval '1 minute' as forged_created_at_reset_ok from reports where reason = 'Vecs datums';
rollback;

\echo '92. Biedru rindas lietotāja pieprasījumā: iziet no galvenās grupas, pēdējais admins iziet vai noņem sev lomu: kļūda P0001 (3 reizes); servisa skripts var'
begin;
insert into clubs (slug, name, created_by) values ('biedru-sargs', 'Biedru sargs', '00000000-0000-0000-0000-000000000006');
insert into club_members (club_id, user_id) values ((select id from clubs where slug = 'biedru-sargs'), '00000000-0000-0000-0000-000000000007');
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000006"}';
select pg_temp.try_sql($$delete from club_members where club_id = (select id from clubs where is_main)
                         and user_id = '00000000-0000-0000-0000-000000000006'$$) = 'P0001' as leave_main_blocked_ok,
       pg_temp.try_sql($$delete from club_members where club_id = (select id from clubs where slug = 'biedru-sargs')
                         and user_id = '00000000-0000-0000-0000-000000000006'$$) = 'P0001' as last_admin_leave_blocked_ok,
       pg_temp.try_sql($$update club_members set role = 'member' where club_id = (select id from clubs where slug = 'biedru-sargs')
                         and user_id = '00000000-0000-0000-0000-000000000006'$$) = 'P0001' as last_admin_demote_blocked_ok;
select pg_temp.try_sql($$update club_members set role = 'admin' where club_id = (select id from clubs where slug = 'biedru-sargs')
                         and user_id = '00000000-0000-0000-0000-000000000007'$$) = 'ok'
   and pg_temp.try_sql($$update club_members set role = 'member' where club_id = (select id from clubs where slug = 'biedru-sargs')
                         and user_id = '00000000-0000-0000-0000-000000000006'$$) = 'ok' as demote_with_second_admin_ok;
select pg_temp.try_sql($$delete from club_members where club_id = (select id from clubs where slug = 'biedru-sargs')
                         and user_id = '00000000-0000-0000-0000-000000000006'$$) = 'ok' as member_leave_ok;
set local request.jwt.claims = '';
select pg_temp.try_sql($$delete from club_members where club_id = (select id from clubs where is_main)
                         and user_id = '00000000-0000-0000-0000-000000000006'$$) = 'ok' as service_main_delete_ok;
rollback;

\echo '93. Jauns lietotājs ar http:// vai javascript: avatāru: konts izveidots, avatar_url tukšs; https avatārs saglabāts'
begin;
create schema if not exists auth;
create table if not exists auth.users (id uuid primary key, email text, raw_user_meta_data jsonb, raw_app_meta_data jsonb);
create trigger on_auth_user_created_v13 after insert on auth.users for each row execute function public.handle_new_user();
insert into auth.users values
  ('00000000-0000-0000-0000-0000000000b1', null, '{"user_name":"httpavatars","avatar_url":"http://x.lv/a.png"}', '{"provider":"github"}'),
  ('00000000-0000-0000-0000-0000000000b2', null, '{"full_name":"Skripts","picture":"javascript:alert(1)"}', '{"provider":"google"}'),
  ('00000000-0000-0000-0000-0000000000b3', null, '{"user_name":"labsavatars","avatar_url":"https://cdn.discordapp.com/avatars/1/a.png"}', '{"provider":"github"}');
select count(*) = 2 and bool_and(avatar_url is null) as bad_avatar_dropped_ok
from profiles where id in ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b2');
select avatar_url = 'https://cdn.discordapp.com/avatars/1/a.png' as good_avatar_kept_ok
from profiles where id = '00000000-0000-0000-0000-0000000000b3';
rollback;

\echo '94. Grupas dzēšana lietotāja pieprasījumā: biedru kaskāde ar administratoru nav bloķēta'
begin;
insert into clubs (slug, name, created_by) values ('kaskade', 'Kaskādes grupa', '00000000-0000-0000-0000-000000000006');
insert into club_members (club_id, user_id) values ((select id from clubs where slug = 'kaskade'), '00000000-0000-0000-0000-000000000007');
set local request.jwt.claims = '{"role":"authenticated","sub":"00000000-0000-0000-0000-000000000006"}';
select pg_temp.try_sql($$delete from clubs where slug = 'kaskade'$$) = 'ok' as club_cascade_ok;
select count(*) = 0 as cascade_members_gone_ok from club_members cm where not exists (select 1 from clubs c where c.id = cm.club_id);
rollback;

\echo '95. vaibo_https_url_ok: https ar U+202E, U+200B vai 501 zīmi: false; parasta https saite: true'
select not vaibo_https_url_ok(U&'https://x.lv/\202Egnp.exe', 500) as url_rtl_rejected_ok,
       not vaibo_https_url_ok(U&'https://x.lv/\200Ba', 500) as url_zero_width_rejected_ok,
       not vaibo_https_url_ok('https://x.lv/' || repeat('a', 488), 500) as url_long_rejected_ok,
       not vaibo_https_url_ok(null, 500) as url_null_false_ok,
       vaibo_https_url_ok('https://lh3.googleusercontent.com/a/x=s96-c', 500) as url_plain_ok;

\echo '96. Faila rinda: nepareizs ceļš, nosaukums ar slīpsvītru, SVG tips, 11 MB, ceļš ar citu lietotāju: kļūda 23514 (5 reizes)'
begin;
create temp table v14 as select
  (select id from clubs where slug = 'vtdt-web') as club,
  '00000000-0000-0000-0000-000000000002'::uuid as anna,
  '00000000-0000-0000-0000-000000000003'::uuid as janis;
select pg_temp.try_sql(format($$insert into attachments (uploader_id, club_id, path, file_name, mime_type, size_bytes)
         values (%L, %L, '../../etc/passwd', 'a.png', 'image/png', 10)$$, anna, club)) = '23514' as bad_path_rejected_ok,
       pg_temp.try_sql(format($$insert into attachments (uploader_id, club_id, path, file_name, mime_type, size_bytes)
         values (%L, %L, %L, '../a.png', 'image/png', 10)$$, anna, club, club || '/' || anna || '/' || gen_random_uuid() || '.png')) = '23514' as bad_name_rejected_ok,
       pg_temp.try_sql(format($$insert into attachments (uploader_id, club_id, path, file_name, mime_type, size_bytes)
         values (%L, %L, %L, 'a.svg', 'image/svg+xml', 10)$$, anna, club, club || '/' || anna || '/' || gen_random_uuid() || '.svg')) = '23514' as svg_rejected_ok,
       pg_temp.try_sql(format($$insert into attachments (uploader_id, club_id, path, file_name, mime_type, size_bytes)
         values (%L, %L, %L, 'liels.zip', 'application/zip', 11534336)$$, anna, club, club || '/' || anna || '/' || gen_random_uuid() || '.zip')) = '23514' as too_big_rejected_ok,
       pg_temp.try_sql(format($$insert into attachments (uploader_id, club_id, path, file_name, mime_type, size_bytes)
         values (%L, %L, %L, 'a.png', 'image/png', 10)$$, anna, club, club || '/' || janis || '/' || gen_random_uuid() || '.png')) = '23514' as foreign_folder_rejected_ok
from v14;
rollback;

\echo '97. Fails ziņā: svešs fails, fails no citas grupas, otrreiz tas pats fails ziņā un atbildē: kļūda (4 reizes); savs fails bez teksta: ok'
begin;
create temp table v14 as select
  (select id from clubs where slug = 'vtdt-web') as club,
  (select id from channels where club_id = (select id from clubs where slug = 'vtdt-web') and kind = 'chat') as chat,
  (select id from channels where club_id = (select id from clubs where is_main) and kind = 'chat') as main_chat,
  '00000000-0000-0000-0000-000000000002'::uuid as anna,
  '00000000-0000-0000-0000-000000000003'::uuid as janis;
insert into attachments (id, uploader_id, club_id, path, file_name, mime_type, size_bytes, width, height)
select 'a0000000-0000-0000-0000-000000000001', anna, club, club || '/' || anna || '/' || gen_random_uuid() || '.png', 'bilde.png', 'image/png', 1000, 640, 480 from v14;
insert into posts (club_id, author_id, title, body, tags)
select club, anna, 'Faila tēma', 'Tēma failu testam', array['jautājums'] from v14;
select pg_temp.try_sql(format($$insert into messages (channel_id, author_id, attachment_id) values (%L, %L, 'a0000000-0000-0000-0000-000000000001')$$, chat, janis)) = 'P0001' as foreign_file_rejected_ok,
       pg_temp.try_sql(format($$insert into messages (channel_id, author_id, attachment_id) values (%L, %L, 'a0000000-0000-0000-0000-000000000001')$$, main_chat, anna)) = 'P0001' as other_club_rejected_ok
from v14;
select pg_temp.try_sql(format($$insert into messages (channel_id, author_id, attachment_id) values (%L, %L, 'a0000000-0000-0000-0000-000000000001')$$, chat, anna)) = 'ok' as file_only_message_ok
from v14;
select pg_temp.try_sql(format($$insert into messages (channel_id, author_id, body, attachment_id) values (%L, %L, 'vēlreiz', 'a0000000-0000-0000-0000-000000000001')$$, chat, anna)) in ('P0001', '23505') as reuse_in_message_rejected_ok,
       pg_temp.try_sql(format($$insert into comments (post_id, author_id, body, attachment_id) select id, %L, '', 'a0000000-0000-0000-0000-000000000001' from posts where title = 'Faila tēma'$$, anna)) = 'P0001' as reuse_in_comment_rejected_ok
from v14;
rollback;

\echo '98. Ziņas failu pēc nosūtīšanas nomainīt vai noņemt: kļūda P0001 (2 reizes); faila rindas dzēšana padara ziņu ar tikai failu par izdzēstu'
begin;
create temp table v14 as select
  (select id from clubs where slug = 'vtdt-web') as club,
  (select id from channels where club_id = (select id from clubs where slug = 'vtdt-web') and kind = 'chat') as chat,
  '00000000-0000-0000-0000-000000000002'::uuid as anna;
insert into attachments (id, uploader_id, club_id, path, file_name, mime_type, size_bytes)
select x.id, anna, club, club || '/' || anna || '/' || gen_random_uuid() || '.txt', 'main.py', 'text/plain', 20
from v14, (values ('a0000000-0000-0000-0000-000000000011'::uuid), ('a0000000-0000-0000-0000-000000000012'::uuid)) x(id);
insert into messages (id, channel_id, author_id, attachment_id)
select 'b0000000-0000-0000-0000-000000000001', chat, anna, 'a0000000-0000-0000-0000-000000000011' from v14;
select pg_temp.try_sql($$update messages set attachment_id = 'a0000000-0000-0000-0000-000000000012' where id = 'b0000000-0000-0000-0000-000000000001'$$) = 'P0001' as swap_rejected_ok,
       pg_temp.try_sql($$update messages set attachment_id = null where id = 'b0000000-0000-0000-0000-000000000001'$$) = 'P0001' as unlink_rejected_ok;
delete from attachments where id = 'a0000000-0000-0000-0000-000000000011';
select attachment_id is null and deleted_at is not null as file_row_delete_marks_deleted_ok from messages where id = 'b0000000-0000-0000-0000-000000000001';
rollback;

\echo '99. attachment_visible: augšupielādētājs redz nepievienotu, cits biedrs nē; privātas grupas ziņā redz biedrs, nebiedrs un viesis nē; izdzēstu redz tikai globālais administrators; publiskas grupas tēmā redz viesis'
begin;
create temp table v14 as select
  '00000000-0000-0000-0000-000000000006'::uuid as marta,
  '00000000-0000-0000-0000-000000000007'::uuid as edgars,
  '00000000-0000-0000-0000-000000000004'::uuid as elza,
  '00000000-0000-0000-0000-000000000001'::uuid as adrians;
insert into clubs (slug, name, created_by, visibility) select 'failu-slepena', 'Failu slepenā', marta, 'private' from v14;
insert into club_members (club_id, user_id) select id, '00000000-0000-0000-0000-000000000004' from clubs where slug = 'failu-slepena';
insert into attachments (id, uploader_id, club_id, path, file_name, mime_type, size_bytes)
select 'a0000000-0000-0000-0000-000000000021', marta, c.id, c.id || '/' || marta || '/' || gen_random_uuid() || '.pdf', 'darbs.pdf', 'application/pdf', 100
from v14, clubs c where c.slug = 'failu-slepena';
select attachment_visible('a0000000-0000-0000-0000-000000000021', marta) as uploader_sees_draft_ok,
       not attachment_visible('a0000000-0000-0000-0000-000000000021', elza) as member_no_draft_ok
from v14;
insert into messages (channel_id, author_id, attachment_id)
select ch.id, marta, 'a0000000-0000-0000-0000-000000000021'
from v14, channels ch join clubs c on c.id = ch.club_id where c.slug = 'failu-slepena' and ch.kind = 'chat';
select attachment_visible('a0000000-0000-0000-0000-000000000021', elza) as private_member_sees_ok,
       not attachment_visible('a0000000-0000-0000-0000-000000000021', edgars) as private_outsider_blocked_ok,
       not attachment_visible('a0000000-0000-0000-0000-000000000021', null) as private_guest_blocked_ok,
       attachment_visible('a0000000-0000-0000-0000-000000000021', adrians) as global_admin_sees_ok
from v14;
update messages set deleted_at = now() where attachment_id = 'a0000000-0000-0000-0000-000000000021';
select not attachment_visible('a0000000-0000-0000-0000-000000000021', elza) as deleted_member_blocked_ok,
       attachment_visible('a0000000-0000-0000-0000-000000000021', adrians) as deleted_admin_sees_ok
from v14;
insert into attachments (id, uploader_id, club_id, path, file_name, mime_type, size_bytes, width, height)
select 'a0000000-0000-0000-0000-000000000023', marta, c.id, c.id || '/' || marta || '/' || gen_random_uuid() || '.jpg', 'foto.jpg', 'image/jpeg', 100, 10, 10
from v14, clubs c where c.slug = 'vtdt-web';
insert into posts (club_id, author_id, title, body, tags, attachment_id)
select c.id, marta, 'Publiska tēma ar failu', 'Publiskas tēmas fails', array['projekts'], 'a0000000-0000-0000-0000-000000000023'
from v14, clubs c where c.slug = 'vtdt-web';
select attachment_visible('a0000000-0000-0000-0000-000000000023', null) as public_post_guest_sees_ok,
       (select visibility from clubs where slug = 'vtdt-web') = 'public' as vtdt_is_public_ok;
rollback;

\echo '100. Izdzēstu ziņu atjaunot (deleted_at atpakaļ uz null): kļūda P0001; virziena zīme faila nosaukumā: kļūda 23514'
begin;
insert into messages (id, channel_id, author_id, body)
select 'b0000000-0000-0000-0000-000000000051', id, '00000000-0000-0000-0000-000000000002', 'izdzēsta'
from channels where club_id = (select id from clubs where slug = 'vtdt-web') and kind = 'chat';
update messages set deleted_at = now() where id = 'b0000000-0000-0000-0000-000000000051';
select pg_temp.try_sql($$update messages set deleted_at = null where id = 'b0000000-0000-0000-0000-000000000051'$$) = 'P0001' as undelete_rejected_ok;
select pg_temp.try_sql(format($$insert into attachments (uploader_id, club_id, path, file_name, mime_type, size_bytes)
         values (%L, %L, %L, %L, 'image/png', 10)$$, '00000000-0000-0000-0000-000000000002', c.id,
         c.id || '/00000000-0000-0000-0000-000000000002/' || gen_random_uuid() || '.png', U&'attels\202Egnp.exe')) = '23514' as bidi_name_rejected_ok
from clubs c where c.slug = 'vtdt-web';
rollback;

\echo '101. profiles_avatar_url_https: https saite un /stickers/<slug>.svg der; http, javascript:, ceļš ar .. un vaicājumu: kļūda 23514'
begin;
select pg_temp.try_sql($$update profiles set avatar_url = 'https://abc.supabase.co/storage/v1/object/public/avatars/x/y.webp' where id = '00000000-0000-0000-0000-000000000006'$$) = 'ok' as https_ok,
       pg_temp.try_sql($$update profiles set avatar_url = '/stickers/zibens.svg' where id = '00000000-0000-0000-0000-000000000006'$$) = 'ok' as sticker_path_ok,
       pg_temp.try_sql($$update profiles set avatar_url = 'http://example.com/a.png' where id = '00000000-0000-0000-0000-000000000006'$$) = '23514' as http_rejected_ok,
       pg_temp.try_sql($$update profiles set avatar_url = 'javascript:alert(1)' where id = '00000000-0000-0000-0000-000000000006'$$) = '23514' as js_rejected_ok,
       pg_temp.try_sql($$update profiles set avatar_url = '/stickers/../api/x.svg' where id = '00000000-0000-0000-0000-000000000006'$$) = '23514' as traversal_rejected_ok,
       pg_temp.try_sql($$update profiles set avatar_url = '/stickers/zibens.svg?x=1' where id = '00000000-0000-0000-0000-000000000006'$$) = '23514' as query_rejected_ok;
rollback;

\echo '102. set_sticker_avatar: sava uzlīme kļūst par avatāru; svešai uzlīmei 42501; neesošai uzlīmei P0002'
begin;
delete from user_stickers where user_id = '00000000-0000-0000-0000-000000000006';
insert into user_stickers (user_id, sticker_id, source) select '00000000-0000-0000-0000-000000000006', id, 'admin' from stickers where slug = 'kafija';
select set_sticker_avatar('00000000-0000-0000-0000-000000000006', (select id from stickers where slug = 'kafija')) = '/stickers/kafija.svg' as own_sticker_ok;
select avatar_url = '/stickers/kafija.svg' as avatar_saved_ok from profiles where id = '00000000-0000-0000-0000-000000000006';
select pg_temp.try_sql($$select set_sticker_avatar('00000000-0000-0000-0000-000000000006', (select id from stickers where slug = 'zibens'))$$) = '42501' as foreign_sticker_rejected_ok,
       pg_temp.try_sql($$select set_sticker_avatar('00000000-0000-0000-0000-000000000006', gen_random_uuid())$$) = 'P0002' as missing_sticker_rejected_ok;
rollback;

\echo '103. attachments_gc_candidates: melnraksts pēc 25 h un izdzēstas ziņas fails pēc 31 dienas ir sarakstā; svaigs melnraksts, nosūtīts fails un nesen izdzēsta ziņa nav; pēc rindas dzēšanas ziņa paliek izdzēsta'
begin;
create temp table v16 as select
  (select id from clubs where slug = 'vtdt-web') as club,
  (select id from channels where club_id = (select id from clubs where slug = 'vtdt-web') and kind = 'chat') as chat,
  '00000000-0000-0000-0000-000000000002'::uuid as anna;
insert into attachments (id, uploader_id, club_id, path, file_name, mime_type, size_bytes, created_at)
select x.id, anna, club, club || '/' || anna || '/' || gen_random_uuid() || '.txt', 'gc.txt', 'text/plain', 10, x.created
from v16, (values
  ('a0000000-0000-0000-0000-000000000031'::uuid, now() - interval '25 hours'),  -- vecs melnraksts
  ('a0000000-0000-0000-0000-000000000032'::uuid, now() - interval '1 hour'),    -- svaigs melnraksts
  ('a0000000-0000-0000-0000-000000000033'::uuid, now() - interval '40 days'),   -- nosūtīts ziņā
  ('a0000000-0000-0000-0000-000000000034'::uuid, now() - interval '40 days'),   -- ziņa izdzēsta pirms 31 dienas
  ('a0000000-0000-0000-0000-000000000035'::uuid, now() - interval '40 days')    -- ziņa izdzēsta vakar
) x(id, created);
-- Ievietošanas trigeris deleted_at nomet uz null, tāpēc dzēšanas laiku uzliek ar update.
create temp table m16 (mid uuid, aid uuid, deleted timestamptz);
insert into m16 values
  ('b0000000-0000-0000-0000-000000000033'::uuid, 'a0000000-0000-0000-0000-000000000033'::uuid, null::timestamptz),
  ('b0000000-0000-0000-0000-000000000034'::uuid, 'a0000000-0000-0000-0000-000000000034'::uuid, now() - interval '31 days'),
  ('b0000000-0000-0000-0000-000000000035'::uuid, 'a0000000-0000-0000-0000-000000000035'::uuid, now() - interval '1 day')
;
insert into messages (id, channel_id, author_id, attachment_id) select mid, chat, anna, aid from v16, m16;
update messages m set deleted_at = m16.deleted from m16 where m.id = m16.mid and m16.deleted is not null;
create temp table t103 as select * from attachments_gc_candidates() where id::text like 'a0000000-0000-0000-0000-00000000003%';
select exists (select 1 from t103 where id = 'a0000000-0000-0000-0000-000000000031' and reason = 'unlinked') as old_draft_listed_ok,
       not exists (select 1 from t103 where id = 'a0000000-0000-0000-0000-000000000032') as fresh_draft_kept_ok,
       not exists (select 1 from t103 where id = 'a0000000-0000-0000-0000-000000000033') as sent_file_kept_ok,
       exists (select 1 from t103 where id = 'a0000000-0000-0000-0000-000000000034' and reason = 'deleted_message') as old_deleted_listed_ok,
       not exists (select 1 from t103 where id = 'a0000000-0000-0000-0000-000000000035') as recent_deleted_kept_ok,
       (select count(*) from t103) = 2 as exactly_two_ok;
delete from attachments where id in (select id from t103);
select deleted_at is not null and attachment_id is null as message_stays_deleted_ok
from messages where id = 'b0000000-0000-0000-0000-000000000034';
rollback;

\echo '104. attachments_gc_delete: izdzēš vecu melnrakstu un atgriež ceļu; ziņas ar atvērtu ziņojumu fails paliek; vecums zem 24 h vai 30 dienām: kļūda P0001'
begin;
create temp table v16 as select
  (select id from clubs where slug = 'vtdt-web') as club,
  (select id from channels where club_id = (select id from clubs where slug = 'vtdt-web') and kind = 'chat') as chat,
  '00000000-0000-0000-0000-000000000002'::uuid as anna,
  '00000000-0000-0000-0000-000000000003'::uuid as janis;
insert into attachments (id, uploader_id, club_id, path, file_name, mime_type, size_bytes, created_at)
select x.id, anna, club, club || '/' || anna || '/' || gen_random_uuid() || '.txt', 'gc.txt', 'text/plain', 10, now() - interval '40 days'
from v16, (values ('a0000000-0000-0000-0000-000000000041'::uuid), ('a0000000-0000-0000-0000-000000000042'::uuid)) x(id);
insert into messages (id, channel_id, author_id, attachment_id)
select 'b0000000-0000-0000-0000-000000000042', chat, anna, 'a0000000-0000-0000-0000-000000000042' from v16;
update messages set deleted_at = now() - interval '31 days' where id = 'b0000000-0000-0000-0000-000000000042';
insert into reports (reporter_id, target_type, target_id, reason)
select janis, 'message', 'b0000000-0000-0000-0000-000000000042', 'Ziņots fails testam' from v16;
create temp table t104 as select * from attachments_gc_delete() where id::text like 'a0000000-0000-0000-0000-00000000004%';
select exists (select 1 from t104 where id = 'a0000000-0000-0000-0000-000000000041' and path like '%.txt') as draft_deleted_ok,
       not exists (select 1 from attachments where id = 'a0000000-0000-0000-0000-000000000041') as draft_row_gone_ok,
       not exists (select 1 from t104 where id = 'a0000000-0000-0000-0000-000000000042') as reported_kept_ok,
       exists (select 1 from attachments where id = 'a0000000-0000-0000-0000-000000000042') as reported_row_stays_ok;
update reports set status = 'resolved' where target_id = 'b0000000-0000-0000-0000-000000000042';
select exists (select 1 from attachments_gc_delete() where id = 'a0000000-0000-0000-0000-000000000042' and reason = 'deleted_message') as resolved_deleted_ok;
select pg_temp.try_sql($$select * from attachments_gc_delete(interval '1 hour')$$) = 'P0001' as short_unlinked_rejected_ok,
       pg_temp.try_sql($$select * from attachments_gc_delete(interval '24 hours', interval '1 day')$$) = 'P0001' as short_deleted_rejected_ok;
rollback;

-- ============================================================
-- v17 grupu joslas izkārtojums (supabase/migrations/20261208080000_v17_rail_layout_core.sql)
-- ============================================================
-- Izkārtojums ar n grupām augšējā līmenī un mapēm pa m grupām. Visi uuid jauni, tātad bez dublikātiem.
create or replace function pg_temp.rail(p_clubs integer, p_folders integer default 0, p_folder_size integer default 2)
returns jsonb language sql volatile as $$
  select jsonb_build_object('v', 1, 'items',
    coalesce((select jsonb_agg(jsonb_build_object('t', 'club', 'id', gen_random_uuid()::text)) from generate_series(1, p_clubs)), '[]'::jsonb)
    || coalesce((select jsonb_agg(jsonb_build_object('t', 'folder', 'id', 'f_mape' || f, 'name', 'Mape ' || f, 'color', 'zale', 'open', true,
                   'clubs', (select jsonb_agg(gen_random_uuid()::text) from generate_series(1, p_folder_size))))
                 from generate_series(1, p_folders) f), '[]'::jsonb))
$$;

\echo '105. vaibo_rail_layout_ok: tukšs, grupas, mape ar 2 un ar 100 grupām, 200 ierakstu, garumzīmes nosaukumā: true'
select vaibo_rail_layout_ok('{"v":1,"items":[]}') as empty_ok,
       vaibo_rail_layout_ok(pg_temp.rail(3, 1, 2)) as clubs_and_folder_ok,
       vaibo_rail_layout_ok(pg_temp.rail(0, 1, 100)) as folder_100_ok,
       vaibo_rail_layout_ok(pg_temp.rail(200)) as items_200_ok,
       vaibo_rail_layout_ok(jsonb_build_object('v', 1, 'items', jsonb_build_array(jsonb_build_object(
         't', 'folder', 'id', 'f_abcd', 'name', 'Mājasdarbi 🦊', 'color', 'plume', 'open', false,
         'clubs', jsonb_build_array(gen_random_uuid()::text, gen_random_uuid()::text))))) as latvian_name_ok;

\echo '106. vaibo_rail_layout_error: katram atteikumam sava kļūda (dublikāts, mapes dublikāts, krāsa, 1 grupa mapē, 101 grupa, 33 zīmes, tukšs nosaukums, nezināma atslēga 3 vietās, 201 ieraksts, > 16384 baiti, v 2, lielie burti, t cits)'
create temp table t106 as select
  gen_random_uuid()::text as a, gen_random_uuid()::text as b, gen_random_uuid()::text as c;
create temp table r106 as select label, vaibo_rail_layout_error(layout) as err, vaibo_rail_layout_ok(layout) as ok from (
  select 'dup_top', jsonb_build_object('v',1,'items',jsonb_build_array(jsonb_build_object('t','club','id',a), jsonb_build_object('t','club','id',a))) from t106
  union all
  select 'dup_folder_top', jsonb_build_object('v',1,'items',jsonb_build_array(jsonb_build_object('t','club','id',a),
    jsonb_build_object('t','folder','id','f_abcd','name','M','color','zale','open',true,'clubs',jsonb_build_array(b, a)))) from t106
  union all
  select 'dup_folder_id', jsonb_build_object('v',1,'items',jsonb_build_array(
    jsonb_build_object('t','folder','id','f_abcd','name','M','color','zale','open',true,'clubs',jsonb_build_array(a, b)),
    jsonb_build_object('t','folder','id','f_abcd','name','N','color','zale','open',true,'clubs',jsonb_build_array(c, gen_random_uuid()::text)))) from t106
  union all
  select 'color', jsonb_build_object('v',1,'items',jsonb_build_array(jsonb_build_object('t','folder','id','f_abcd','name','M','color','sarkans','open',true,'clubs',jsonb_build_array(a, b)))) from t106
  union all
  select 'one_club', jsonb_build_object('v',1,'items',jsonb_build_array(jsonb_build_object('t','folder','id','f_abcd','name','M','color','zale','open',true,'clubs',jsonb_build_array(a)))) from t106
  union all
  select 'folder_101', pg_temp.rail(0, 1, 101)
  union all
  select 'name_33', jsonb_build_object('v',1,'items',jsonb_build_array(jsonb_build_object('t','folder','id','f_abcd','name',repeat('ā', 33),'color','zale','open',true,'clubs',jsonb_build_array(a, b)))) from t106
  union all
  select 'name_blank', jsonb_build_object('v',1,'items',jsonb_build_array(jsonb_build_object('t','folder','id','f_abcd','name',U&'\200B ','color','zale','open',true,'clubs',jsonb_build_array(a, b)))) from t106
  union all
  select 'key_root', '{"v":1,"items":[],"x":1}'::jsonb
  union all
  select 'key_club', jsonb_build_object('v',1,'items',jsonb_build_array(jsonb_build_object('t','club','id',a,'name','x'))) from t106
  union all
  select 'key_folder', jsonb_build_object('v',1,'items',jsonb_build_array(jsonb_build_object('t','folder','id','f_abcd','name','M','color','zale','open',true,'clubs',jsonb_build_array(a, b),'icon','x'))) from t106
  union all
  select 'items_201', pg_temp.rail(201)
  union all
  select 'bytes', pg_temp.rail(100, 3, 100)
  union all
  select 'version', '{"v":2,"items":[]}'::jsonb
  union all
  select 'upper_uuid', jsonb_build_object('v',1,'items',jsonb_build_array(jsonb_build_object('t','club','id',upper(a)))) from t106
  union all
  select 'bad_t', '{"v":1,"items":[{"t":"channel","id":"x"}]}'::jsonb
) x(label, layout);
select count(*) = 16 and not bool_or(ok) as all_rejected_ok from r106;
select bool_and(err = 'Grupa izkārtojumā atkārtojas') as duplicate_club_ok from r106 where label in ('dup_top', 'dup_folder_top');
select (select err from r106 where label = 'dup_folder_id') = 'Mapes id atkārtojas' as duplicate_folder_ok,
       (select err from r106 where label = 'color') = 'Mapes krāsa ir zale, kirsis, saule, debess vai plume' as color_ok,
       (select err from r106 where label = 'one_club') = 'Mapē ir 2 līdz 100 grupu' as one_club_ok,
       (select err from r106 where label = 'folder_101') = 'Mapē ir 2 līdz 100 grupu' as folder_101_ok,
       (select err from r106 where label = 'name_33') = 'Mapes nosaukums ir 1 līdz 32 zīmes' as long_name_ok,
       (select err from r106 where label = 'name_blank') = 'Mapes nosaukums ir 1 līdz 32 zīmes' as blank_name_ok,
       (select err from r106 where label = 'key_root') = 'Izkārtojumā drīkst būt tikai v un items' as root_key_ok,
       (select err from r106 where label = 'key_club') = 'Grupas ierakstā drīkst būt tikai t un id' as club_key_ok,
       (select err from r106 where label = 'key_folder') = 'Mapē drīkst būt tikai t, id, name, color, open un clubs' as folder_key_ok,
       (select err from r106 where label = 'items_201') = 'Joslā ne vairāk kā 200 ierakstu' as items_201_ok,
       (select err from r106 where label = 'bytes') = 'Izkārtojums ir lielāks par 16384 baitiem' as too_big_ok,
       (select err from r106 where label = 'version') = 'Nezināma izkārtojuma versija' as version_ok,
       (select err from r106 where label = 'upper_uuid') = 'Grupas id nav derīgs uuid' as upper_uuid_ok,
       (select err from r106 where label = 'bad_t') = 'Ieraksta veids t ir club vai folder' as bad_t_ok;
select vaibo_rail_layout_ok('null'::jsonb) = false and vaibo_rail_layout_ok('[]'::jsonb) = false
   and vaibo_rail_layout_ok('{"v":1,"items":{}}') = false and vaibo_rail_layout_ok('{"v":1,"items":[1]}') = false
   and vaibo_rail_layout_ok('{"v":1,"items":[{"t":"folder","id":"f_abcd","name":"M","color":"zale","open":"true","clubs":[]}]}') = false
   as wrong_types_ok;
drop table t106, r106;

\echo '107. save_rail_layout: īpašnieks saglabā un nolasa; otrā saglabāšana pārraksta to pašu rindu; nederīgs izkārtojums 22023 un rinda nemainās; tiešs insert ar nederīgu formu 23514; nav profila P0002'
begin;
select save_rail_layout('00000000-0000-0000-0000-000000000002', '{"v":1,"items":[{"t":"club","id":"11111111-1111-4111-8111-111111111111"}]}');
select layout = '{"v":1,"items":[{"t":"club","id":"11111111-1111-4111-8111-111111111111"}]}'::jsonb as owner_reads_ok
from rail_layouts where user_id = '00000000-0000-0000-0000-000000000002';
update rail_layouts set updated_at = now() - interval '1 day' where user_id = '00000000-0000-0000-0000-000000000002';
select save_rail_layout('00000000-0000-0000-0000-000000000002', '{"v":1,"items":[]}');
select count(*) = 1 as one_row_ok,
       bool_and(layout = '{"v":1,"items":[]}'::jsonb) as overwritten_ok,
       bool_and(updated_at > now() - interval '1 minute') as updated_at_ok
from rail_layouts where user_id = '00000000-0000-0000-0000-000000000002';
select pg_temp.try_sql($$select save_rail_layout('00000000-0000-0000-0000-000000000002', '{"v":1,"items":[{"t":"folder","id":"f_abcd","name":"M","color":"melns","open":true,"clubs":["11111111-1111-4111-8111-111111111111","22222222-2222-4222-8222-222222222222"]}]}')$$) = '22023' as invalid_rpc_rejected_ok;
select layout = '{"v":1,"items":[]}'::jsonb as row_unchanged_ok from rail_layouts where user_id = '00000000-0000-0000-0000-000000000002';
select pg_temp.try_sql($$insert into rail_layouts (user_id, layout) values ('00000000-0000-0000-0000-000000000003', '{"v":1,"items":[],"admin":true}')$$) = '23514' as direct_check_ok,
       pg_temp.try_sql($$select save_rail_layout(gen_random_uuid(), '{"v":1,"items":[]}')$$) = 'P0002' as missing_profile_ok;
rollback;

\echo '108. rail_layouts: profila dzēšana izdzēš izkārtojumu (cascade, demo dzēšanai is_demo nav vajadzīgs)'
begin;
insert into profiles (id, username, is_demo) values ('00000000-0000-0000-0000-0000000000d1', 'demo-josla', true);
select save_rail_layout('00000000-0000-0000-0000-0000000000d1', '{"v":1,"items":[]}');
select delete_demo_data() is not null as demo_deleted_ok;
select not exists (select 1 from rail_layouts where user_id = '00000000-0000-0000-0000-0000000000d1') as cascade_ok;
rollback;

\echo '109. v17 rls fails ar Supabase lomām: īpašnieks saglabā caur rpc un redz savu; otrs neredz; tiešs insert, update, delete 42501; anon rpc un select 42501; save_rail_layout pārlūkam 42501'
-- Lokāli auth shēmas nav. auth.uid() makets lasa request.jwt.claim.sub tāpat kā Supabase. require_uid no v2_rls.
begin;
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated;
create or replace function public.require_uid() returns uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Vispirms ienāc';
  end if;
  return auth.uid();
end $$;
\ir migrations/20261208080100_v17_rail_layout_rls.sql
select relrowsecurity as rls_enabled_ok from pg_class where oid = 'public.rail_layouts'::regclass;
create temp table r109 (label text, state text);
grant insert, select on r109 to anon, authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
set local role authenticated;
select rpc_save_rail_layout('{"v":1,"items":[{"t":"club","id":"11111111-1111-4111-8111-111111111111"}]}');
select count(*) = 1 as owner_sees_own_ok from rail_layouts;
insert into r109 values
  ('insert_own', pg_temp.try_sql($$insert into rail_layouts (user_id, layout) values ('00000000-0000-0000-0000-000000000002', '{"v":1,"items":[]}') on conflict do nothing$$)),
  ('update_own', pg_temp.try_sql($$update rail_layouts set layout = '{"v":1,"items":[]}'$$)),
  ('delete_own', pg_temp.try_sql($$delete from rail_layouts$$)),
  ('save_for_other', pg_temp.try_sql($$select save_rail_layout('00000000-0000-0000-0000-000000000003', '{"v":1,"items":[]}')$$)),
  ('rpc_invalid', pg_temp.try_sql($$select rpc_save_rail_layout('{"v":1,"items":[{"t":"club","id":"x"}]}')$$));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
select count(*) = 0 as other_user_sees_nothing_ok from rail_layouts;
insert into r109 values ('other_update', pg_temp.try_sql($$update rail_layouts set layout = '{"v":1,"items":[]}' where user_id = '00000000-0000-0000-0000-000000000002'$$));
reset role;
select set_config('request.jwt.claim.sub', '', true);
set local role anon;
insert into r109 values
  ('anon_rpc', pg_temp.try_sql($$select rpc_save_rail_layout('{"v":1,"items":[]}')$$)),
  ('anon_select', pg_temp.try_sql($$select 1 from rail_layouts$$));
reset role;
select bool_and(state = '42501') and count(*) = 7 as denied_ok
from r109 where label in ('insert_own', 'update_own', 'delete_own', 'save_for_other', 'other_update', 'anon_rpc', 'anon_select');
select state = '22023' as rpc_invalid_rejected_ok from r109 where label = 'rpc_invalid';
select layout = '{"v":1,"items":[{"t":"club","id":"11111111-1111-4111-8111-111111111111"}]}'::jsonb as owner_row_intact_ok
from rail_layouts where user_id = '00000000-0000-0000-0000-000000000002';
rollback;

-- ============================================================
-- v18 mīkstā dzēšana (supabase/migrations/20261208090000_v18_soft_delete_core.sql un _rls.sql)
-- ============================================================
-- Lietotāji: adrians (1) globālais administrators; anna (2), janis (3) vtdt-web administratori; marta (6) vtdt-web biedre;
-- edgars (7) vtdt-web nav biedrs. Privātā grupa v18-priv: marta administratore, anna un janis biedri.
-- P1 vtdt-web (marta), P2 v18-priv (janis), P3 vtdt-web (janis). C1 uz P3 (marta), C2 uz P2 (anna), C3 uz P1 (karlis).
create or replace function pg_temp.try_msg(p_sql text) returns text
language plpgsql as $$
begin
  execute p_sql;
  return 'ok';
exception when others then
  return sqlstate || ' ' || sqlerrm;
end $$;

create or replace function pg_temp.v18_fixture() returns void
language plpgsql as $$
begin
  insert into clubs (id, slug, name, visibility) values ('18000000-0000-0000-0000-0000000000c1', 'v18-priv', 'V18 privātā', 'private');
  insert into club_members (club_id, user_id, role) values
    ('18000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000006', 'admin'),
    ('18000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000002', 'member'),
    ('18000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000003', 'member');
  insert into posts (id, club_id, author_id, title, body, tags) values
    ('18000000-0000-0000-0000-0000000000f1', (select id from clubs where slug = 'vtdt-web'), '00000000-0000-0000-0000-000000000006', 'V18 tēma 1', 'Martas tēma publiskajā grupā', '{pārējais}'),
    ('18000000-0000-0000-0000-0000000000f2', '18000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-000000000003', 'V18 tēma 2', 'Jāņa tēma privātajā grupā', '{pārējais}'),
    ('18000000-0000-0000-0000-0000000000f3', (select id from clubs where slug = 'vtdt-web'), '00000000-0000-0000-0000-000000000003', 'V18 tēma 3', 'Jāņa tēma publiskajā grupā', '{pārējais}');
  insert into comments (id, post_id, author_id, body) values
    ('18000000-0000-0000-0000-0000000000e1', '18000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-000000000006', 'Martas atbilde'),
    ('18000000-0000-0000-0000-0000000000e2', '18000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-000000000002', 'Annas atbilde'),
    ('18000000-0000-0000-0000-0000000000e3', '18000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000005', 'Kārļa atbilde');
end $$;

\echo '110. soft_delete_post: autors dzēš (deleted_at, deleted_by); atkārtots izsaukums atgriež to pašu laiku un deleted_by nemaina; svešs: P0001, tēma nemainās'
begin;
select pg_temp.v18_fixture();
select soft_delete_post('18000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000006') = now() as author_deletes_ok;
select deleted_at = now() and deleted_by = '00000000-0000-0000-0000-000000000006' as row_marked_ok
from posts where id = '18000000-0000-0000-0000-0000000000f1';
select soft_delete_post('18000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000006') = now()
   and soft_delete_post('18000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000002') = now() as repeat_returns_same_ok;
select deleted_by = '00000000-0000-0000-0000-000000000006' as deleted_by_kept_ok
from posts where id = '18000000-0000-0000-0000-0000000000f1';
select pg_temp.try_msg($$select soft_delete_post('18000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-000000000007')$$)
       = 'P0001 Tēmu dzēš autors vai grupas administrators' as stranger_rejected_ok,
       (select deleted_at is null from posts where id = '18000000-0000-0000-0000-0000000000f3') as stranger_target_unchanged_ok,
       pg_temp.try_msg($$select soft_delete_post('18000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-000000000006')$$)
       = 'P0001 Tēmu dzēš autors vai grupas administrators' as member_rejected_ok;
rollback;

\echo '111. soft_delete_post: kapteinis savā grupā var (vtdt-web anna, v18-priv marta); marta kā kapteine citā grupā (vtdt-web): P0001; globālais administrators privātā grupā bez biedra statusa var'
begin;
select pg_temp.v18_fixture();
select pg_temp.try_msg($$select soft_delete_post('18000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-000000000006')$$)
       = 'P0001 Tēmu dzēš autors vai grupas administrators' as captain_other_club_rejected_ok;
select soft_delete_post('18000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-000000000002') is not null as captain_own_club_ok;
select deleted_by = '00000000-0000-0000-0000-000000000002' as captain_recorded_ok from posts where id = '18000000-0000-0000-0000-0000000000f3';
select soft_delete_post('18000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-000000000006') is not null as private_captain_ok;
select soft_delete_comment('18000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-000000000001') is not null as global_admin_ok,
       not exists (select 1 from club_members where club_id = '18000000-0000-0000-0000-0000000000c1'
                   and user_id = '00000000-0000-0000-0000-000000000001') as admin_not_member_ok;
rollback;

\echo '112. Nebiedrs privātā grupā: tēmai un atbildei tā pati kļūda kā neesošam id; biedrs izdzēstai svešai tēmai: "nav atrasta"'
begin;
select pg_temp.v18_fixture();
select pg_temp.try_msg($$select soft_delete_post('18000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-000000000007')$$)
       = pg_temp.try_msg($$select soft_delete_post(gen_random_uuid(), '00000000-0000-0000-0000-000000000007')$$) as post_same_error_ok,
       pg_temp.try_msg($$select soft_delete_post(gen_random_uuid(), '00000000-0000-0000-0000-000000000007')$$) = 'P0001 Tēma nav atrasta' as post_not_found_text_ok,
       pg_temp.try_msg($$select soft_delete_comment('18000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-000000000007')$$)
       = pg_temp.try_msg($$select soft_delete_comment(gen_random_uuid(), '00000000-0000-0000-0000-000000000007')$$) as comment_same_error_ok,
       pg_temp.try_msg($$select soft_delete_post('18000000-0000-0000-0000-0000000000f2', null)$$) = 'P0001 Tēma nav atrasta' as no_user_ok;
select soft_delete_post('18000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-000000000003') is not null as author_deleted_ok;
select pg_temp.try_msg($$select soft_delete_post('18000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-000000000002')$$)
       = 'P0001 Tēma nav atrasta' as deleted_hidden_from_member_ok;
rollback;

\echo '113. soft_delete_comment: autors dzēš; svešs P0001; kapteinis savā grupā var; izdzēstas tēmas atbildi svešs biedrs neatrod'
begin;
select pg_temp.v18_fixture();
select soft_delete_comment('18000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000006') is not null as author_ok;
select deleted_by = '00000000-0000-0000-0000-000000000006' as recorded_ok from comments where id = '18000000-0000-0000-0000-0000000000e1';
select pg_temp.try_msg($$select soft_delete_comment('18000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-000000000007')$$)
       = 'P0001 Atbildi dzēš autors vai grupas administrators' as stranger_rejected_ok,
       (select deleted_at is null from comments where id = '18000000-0000-0000-0000-0000000000e3') as unchanged_ok;
select soft_delete_comment('18000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-000000000003') is not null as captain_ok;
select soft_delete_post('18000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-000000000003') is not null as post_deleted_ok;
select pg_temp.try_msg($$select soft_delete_comment('18000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-000000000003')$$)
       = 'P0001 Atbilde nav atrasta' as comment_of_deleted_post_hidden_ok,
       soft_delete_comment('18000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-000000000002') is not null as own_comment_still_ok;
rollback;

\echo '114. Atjaunot nevar: deleted_at null vai cits laiks, deleted_by cits: P0001; izdzēstu tēmu labot: P0001; deleted_by bez deleted_at: 23514; dzēsēja profila dzēšana: deleted_by null, tēma paliek izdzēsta'
begin;
select pg_temp.v18_fixture();
select soft_delete_post('18000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000006') is not null as deleted_ok,
       soft_delete_comment('18000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000006') is not null as comment_deleted_ok;
select pg_temp.try_msg($$update posts set deleted_at = null, deleted_by = null where id = '18000000-0000-0000-0000-0000000000f1'$$) = 'P0001 Izdzēstu tēmu nevar atjaunot' as post_undelete_rejected_ok,
       pg_temp.try_sql($$update posts set deleted_at = now() - interval '1 day' where id = '18000000-0000-0000-0000-0000000000f1'$$) = 'P0001' as post_redate_rejected_ok,
       pg_temp.try_sql($$update posts set deleted_by = '00000000-0000-0000-0000-000000000002' where id = '18000000-0000-0000-0000-0000000000f1'$$) = 'P0001' as post_reassign_rejected_ok,
       pg_temp.try_msg($$update posts set title = 'Jauns virsraksts' where id = '18000000-0000-0000-0000-0000000000f1'$$) = 'P0001 Izdzēstu tēmu nevar labot' as post_edit_rejected_ok,
       pg_temp.try_msg($$update comments set deleted_at = null, deleted_by = null where id = '18000000-0000-0000-0000-0000000000e1'$$) = 'P0001 Izdzēstu atbildi nevar atjaunot' as comment_undelete_rejected_ok,
       pg_temp.try_sql($$update posts set deleted_by = '00000000-0000-0000-0000-000000000002' where id = '18000000-0000-0000-0000-0000000000f3'$$) = '23514' as deleted_by_alone_rejected_ok;
select deleted_at is not null as still_deleted_ok from posts where id = '18000000-0000-0000-0000-0000000000f1';
insert into profiles (id, username, is_global_admin) values ('00000000-0000-0000-0000-0000000000d8', 'v18-moderators', true);
select soft_delete_post('18000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-0000000000d8') is not null as temp_admin_deleted_ok;
delete from profiles where id = '00000000-0000-0000-0000-0000000000d8';
select deleted_at is not null and deleted_by is null as deleter_gone_ok from posts where id = '18000000-0000-0000-0000-0000000000f3';
rollback;

\echo '115. Izdzēstai tēmai: atbilde, atbilde uz izdzēstu atbildi, balss, balss maiņa, emoji uz tēmas, tās atbildes un izdzēstas atbildes: P0001 (7 reizes); dzīvai tēmai der; balss noņemšana der'
begin;
select pg_temp.v18_fixture();
insert into votes (post_id, user_id, value) values ('18000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000002', 1);
select soft_delete_post('18000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000006') is not null as post_deleted_ok,
       soft_delete_comment('18000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000006') is not null as comment_deleted_ok;
create temp table r115 as select label, pg_temp.try_msg(stmt) as state from (values
  ('comment', $$insert into comments (post_id, author_id, body) values ('18000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000002', 'Vēl viena')$$),
  ('reply_deleted', $$insert into comments (post_id, parent_id, author_id, body) values ('18000000-0000-0000-0000-0000000000f3', '18000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000002', 'Atbilde dzēstai')$$),
  ('vote', $$insert into votes (post_id, user_id, value) values ('18000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000003', 1)$$),
  ('vote_change', $$update votes set value = -1 where post_id = '18000000-0000-0000-0000-0000000000f1' and user_id = '00000000-0000-0000-0000-000000000002'$$),
  ('emoji_post', $$insert into emoji_reactions (post_id, user_id, emoji) values ('18000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000002', '🔥')$$),
  ('emoji_comment_of_deleted_post', $$insert into emoji_reactions (comment_id, user_id, emoji) values ('18000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-000000000002', '🔥')$$),
  ('emoji_deleted_comment', $$insert into emoji_reactions (comment_id, user_id, emoji) values ('18000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000002', '🔥')$$)
) x(label, stmt);
select count(*) = 7 and bool_and(state like 'P0001 Izdzēst%') as all_rejected_ok from r115;
select (select state from r115 where label = 'comment') = 'P0001 Izdzēstai tēmai nevar atbildēt' as comment_text_ok,
       (select state from r115 where label = 'reply_deleted') = 'P0001 Izdzēstai atbildei nevar atbildēt' as reply_text_ok,
       (select state from r115 where label = 'vote') = 'P0001 Izdzēstai tēmai nevar balsot' as vote_text_ok,
       (select state from r115 where label = 'emoji_deleted_comment') = 'P0001 Izdzēstai atbildei nevar pievienot reakciju' as emoji_text_ok;
select pg_temp.try_sql($$insert into comments (post_id, author_id, body) values ('18000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-000000000002', 'Dzīvai tēmai')$$) = 'ok' as live_comment_ok,
       pg_temp.try_sql($$insert into votes (post_id, user_id, value) values ('18000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-000000000002', 1)$$) = 'ok' as live_vote_ok,
       pg_temp.try_sql($$insert into emoji_reactions (post_id, user_id, emoji) values ('18000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-000000000002', '🔥')$$) = 'ok' as live_emoji_ok,
       pg_temp.try_sql($$delete from votes where post_id = '18000000-0000-0000-0000-0000000000f1'$$) = 'ok' as unvote_deleted_ok;
drop table r115;
rollback;

\echo '116. moderate_report: parastam lietotājam un nezināmai darbībai P0001; remove dzēš tēmu un aizver 2 ziņojumus par to, citu atstāj; atkārtots remove neko nemaina; dismiss; atbilde un ziņa; ship un profile: P0001'
begin;
select pg_temp.v18_fixture();
insert into messages (id, channel_id, author_id, body)
select '18000000-0000-0000-0000-0000000000a1', id, '00000000-0000-0000-0000-000000000006', 'Ziņota ziņa'
from channels where club_id = (select id from clubs where slug = 'vtdt-web') and kind = 'chat';
insert into ships (id, user_id, title, repo_url) values ('18000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-000000000006', 'V18 projekts', 'https://github.com/vaibo/v18');
insert into reports (id, reporter_id, target_type, target_id, reason) values
  ('18000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000006', 'post',    '18000000-0000-0000-0000-0000000000f3', 'Ziņojums 1'),
  ('18000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000007', 'post',    '18000000-0000-0000-0000-0000000000f3', 'Ziņojums 2'),
  ('18000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000007', 'post',    '18000000-0000-0000-0000-0000000000f1', 'Ziņojums 3'),
  ('18000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000007', 'comment', '18000000-0000-0000-0000-0000000000e1', 'Ziņojums 4'),
  ('18000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000007', 'message', '18000000-0000-0000-0000-0000000000a1', 'Ziņojums 5'),
  ('18000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000007', 'ship',    '18000000-0000-0000-0000-0000000000b1', 'Ziņojums 6'),
  ('18000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000007', 'profile', '00000000-0000-0000-0000-000000000006', 'Ziņojums 7');
select pg_temp.try_msg($$select moderate_report('18000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', 'remove')$$)
       = 'P0001 Ziņojumus izskata tikai globālais administrators' as captain_rejected_ok,
       pg_temp.try_msg($$select moderate_report('18000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'ban')$$)
       = 'P0001 Darbība ir remove vai dismiss' as bad_action_ok,
       pg_temp.try_msg($$select moderate_report(gen_random_uuid(), '00000000-0000-0000-0000-000000000001', 'remove')$$)
       = 'P0001 Ziņojums nav atrasts' as missing_report_ok;
create temp table r116 as select moderate_report('18000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'remove') as res;
select res = jsonb_build_object('report_id', '18000000-0000-0000-0000-000000000001', 'action', 'remove', 'status', 'resolved',
         'target_type', 'post', 'target_id', '18000000-0000-0000-0000-0000000000f3',
         'target_found', true, 'target_removed', true, 'reports_closed', 2) as remove_result_ok from r116;
select (select deleted_at is not null and deleted_by = '00000000-0000-0000-0000-000000000001' from posts where id = '18000000-0000-0000-0000-0000000000f3') as post_removed_ok,
       (select bool_and(status = 'resolved' and handled_by = '00000000-0000-0000-0000-000000000001') from reports
        where id in ('18000000-0000-0000-0000-000000000001', '18000000-0000-0000-0000-000000000002')) as both_resolved_ok,
       (select status from reports where id = '18000000-0000-0000-0000-000000000003') = 'open' as other_target_open_ok;
select moderate_report('18000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'remove')->>'target_removed' = 'false'
   and moderate_report('18000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'remove')->>'reports_closed' = '0' as repeat_remove_noop_ok;
select pg_temp.try_msg($$select moderate_report('18000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'dismiss')$$)
       = 'P0001 Ziņojums jau ir atrisināts, saturs noņemts' as dismiss_resolved_rejected_ok;
select moderate_report('18000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', 'dismiss')->>'status' = 'dismissed' as dismiss_ok;
select (select status = 'dismissed' and handled_by = '00000000-0000-0000-0000-000000000001' from reports where id = '18000000-0000-0000-0000-000000000003') as dismiss_marked_ok,
       (select deleted_at is null from posts where id = '18000000-0000-0000-0000-0000000000f1') as dismiss_keeps_post_ok;
select moderate_report('18000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000001', 'remove')->>'target_removed' = 'true' as comment_removed_ok,
       moderate_report('18000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000001', 'remove')->>'target_removed' = 'true' as message_removed_ok;
select (select deleted_by = '00000000-0000-0000-0000-000000000001' from comments where id = '18000000-0000-0000-0000-0000000000e1') as comment_marked_ok,
       (select deleted_at is not null from messages where id = '18000000-0000-0000-0000-0000000000a1') as message_marked_ok;
select pg_temp.try_msg($$select moderate_report('18000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000001', 'remove')$$)
       = 'P0001 Projektu šeit noņemt nevar. To dara projektu izskatīšanā.' as ship_rejected_ok,
       pg_temp.try_msg($$select moderate_report('18000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000001', 'remove')$$)
       = 'P0001 Profilu šeit noņemt nevar. Kontu dzēš Supabase Auth panelī.' as profile_rejected_ok,
       (select count(*) from reports where id in ('18000000-0000-0000-0000-000000000006', '18000000-0000-0000-0000-000000000007') and status = 'open') = 2 as ship_profile_still_open_ok;
rollback;

\echo '117. Storage tīrīšana: izdzēstas tēmas un atbildes fails pēc 31 dienas sarakstā (arī dzīva atbilde izdzēstā tēmā); pēc 1 dienas, ar atvērtu ziņojumu par tēmu vai atbildi un dzīvas atbildes fails nav; gc_delete atstāj tēmu izdzēstu'
begin;
create temp table v18gc as select (select id from clubs where slug = 'vtdt-web') as club, '00000000-0000-0000-0000-000000000002'::uuid as anna;
insert into attachments (id, uploader_id, club_id, path, file_name, mime_type, size_bytes, created_at)
select x.id, anna, club, club || '/' || anna || '/' || gen_random_uuid() || '.txt', 'gc.txt', 'text/plain', 10, now() - interval '40 days'
from v18gc, (values ('a0000000-0000-0000-0000-000000000051'::uuid), ('a0000000-0000-0000-0000-000000000052'::uuid),
  ('a0000000-0000-0000-0000-000000000053'::uuid), ('a0000000-0000-0000-0000-000000000054'::uuid),
  ('a0000000-0000-0000-0000-000000000055'::uuid), ('a0000000-0000-0000-0000-000000000056'::uuid),
  ('a0000000-0000-0000-0000-000000000057'::uuid)) x(id);
insert into posts (id, club_id, author_id, title, body, tags, attachment_id)
select x.id, club, anna, 'GC tēma', 'Tēma ar failu tīrīšanai', '{pārējais}', x.aid
from v18gc, (values
  ('18000000-0000-0000-0000-000000000051'::uuid, 'a0000000-0000-0000-0000-000000000051'::uuid),  -- izdzēsta pirms 31 dienas
  ('18000000-0000-0000-0000-000000000052'::uuid, 'a0000000-0000-0000-0000-000000000052'::uuid),  -- izdzēsta vakar
  ('18000000-0000-0000-0000-000000000053'::uuid, 'a0000000-0000-0000-0000-000000000053'::uuid),  -- izdzēsta pirms 31 dienas, atvērts ziņojums
  ('18000000-0000-0000-0000-000000000054'::uuid, null::uuid),                                     -- dzīva, atbilde izdzēsta pirms 31 dienas
  ('18000000-0000-0000-0000-000000000055'::uuid, null::uuid),                                     -- izdzēsta pirms 31 dienas, atbilde dzīva
  ('18000000-0000-0000-0000-000000000056'::uuid, null::uuid),                                     -- dzīva, atbilde dzīva
  ('18000000-0000-0000-0000-000000000057'::uuid, null::uuid)                                      -- dzīva, atbilde izdzēsta, ziņojums par tēmu
) x(id, aid);
insert into comments (id, post_id, author_id, body, attachment_id)
select x.id, x.pid, anna, 'GC atbilde', x.aid from v18gc, (values
  ('18000000-0000-0000-0000-000000000154'::uuid, '18000000-0000-0000-0000-000000000054'::uuid, 'a0000000-0000-0000-0000-000000000054'::uuid),
  ('18000000-0000-0000-0000-000000000155'::uuid, '18000000-0000-0000-0000-000000000055'::uuid, 'a0000000-0000-0000-0000-000000000055'::uuid),
  ('18000000-0000-0000-0000-000000000156'::uuid, '18000000-0000-0000-0000-000000000056'::uuid, 'a0000000-0000-0000-0000-000000000056'::uuid),
  ('18000000-0000-0000-0000-000000000157'::uuid, '18000000-0000-0000-0000-000000000057'::uuid, 'a0000000-0000-0000-0000-000000000057'::uuid)
) x(id, pid, aid);
update posts set deleted_at = now() - interval '31 days'
 where id in ('18000000-0000-0000-0000-000000000051', '18000000-0000-0000-0000-000000000053', '18000000-0000-0000-0000-000000000055');
update posts set deleted_at = now() - interval '1 day' where id = '18000000-0000-0000-0000-000000000052';
update comments set deleted_at = now() - interval '31 days'
 where id in ('18000000-0000-0000-0000-000000000154', '18000000-0000-0000-0000-000000000157');
insert into reports (reporter_id, target_type, target_id, reason) values
  ('00000000-0000-0000-0000-000000000003', 'post', '18000000-0000-0000-0000-000000000053', 'Ziņots fails'),
  ('00000000-0000-0000-0000-000000000003', 'post', '18000000-0000-0000-0000-000000000057', 'Ziņota tēma');
create temp table t117 as select * from attachments_gc_candidates() where id::text like 'a0000000-0000-0000-0000-00000000005%';
select exists (select 1 from t117 where id = 'a0000000-0000-0000-0000-000000000051' and reason = 'deleted_post') as old_post_listed_ok,
       not exists (select 1 from t117 where id = 'a0000000-0000-0000-0000-000000000052') as recent_post_kept_ok,
       not exists (select 1 from t117 where id = 'a0000000-0000-0000-0000-000000000053') as reported_post_kept_ok,
       exists (select 1 from t117 where id = 'a0000000-0000-0000-0000-000000000054' and reason = 'deleted_comment') as old_comment_listed_ok,
       exists (select 1 from t117 where id = 'a0000000-0000-0000-0000-000000000055' and reason = 'deleted_comment') as comment_of_deleted_post_listed_ok,
       not exists (select 1 from t117 where id = 'a0000000-0000-0000-0000-000000000056') as live_comment_kept_ok,
       not exists (select 1 from t117 where id = 'a0000000-0000-0000-0000-000000000057') as comment_post_reported_kept_ok,
       (select count(*) from t117) = 3 as exactly_three_ok;
select count(*) = 3 as gc_deleted_three_ok from attachments_gc_delete() where id::text like 'a0000000-0000-0000-0000-00000000005%';
select deleted_at is not null and attachment_id is null as post_stays_deleted_ok from posts where id = '18000000-0000-0000-0000-000000000051';
select deleted_at is not null and attachment_id is null as comment_stays_deleted_ok from comments where id = '18000000-0000-0000-0000-000000000154';
select exists (select 1 from attachments where id = 'a0000000-0000-0000-0000-000000000053') as reported_row_stays_ok;
rollback;

\echo '118. Redzamība: izdzēstas tēmas un tās atbildes failu redz augšupielādētājs un globālais administrators, biedrs un viesis nē; viesu skatos nav izdzēstu tēmu, atbilžu, izdzēstas tēmas atbilžu un reakciju; reply_count skaita dzīvās'
begin;
select pg_temp.v18_fixture();
insert into attachments (id, uploader_id, club_id, path, file_name, mime_type, size_bytes)
select x.id, x.uploader, c.id, c.id || '/' || x.uploader || '/' || gen_random_uuid() || '.txt', 'v18.txt', 'text/plain', 10
from clubs c, (values ('a0000000-0000-0000-0000-000000000061'::uuid, '00000000-0000-0000-0000-000000000006'::uuid),
                      ('a0000000-0000-0000-0000-000000000062'::uuid, '00000000-0000-0000-0000-000000000005'::uuid)) x(id, uploader)
where c.slug = 'vtdt-web';
-- Failu pievieno tikai izveidojot (v14), tāpēc P4 ar failu un tās atbilde C4 ar failu.
insert into posts (id, club_id, author_id, title, body, tags, attachment_id)
select '18000000-0000-0000-0000-0000000000f4', id, '00000000-0000-0000-0000-000000000006', 'V18 tēma 4', 'Martas tēma ar failu', '{pārējais}', 'a0000000-0000-0000-0000-000000000061'
from clubs where slug = 'vtdt-web';
insert into comments (post_id, author_id, body, attachment_id)
values ('18000000-0000-0000-0000-0000000000f4', '00000000-0000-0000-0000-000000000005', 'Kārļa fails', 'a0000000-0000-0000-0000-000000000062');
insert into comments (post_id, author_id, body) values ('18000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-000000000002', 'Otrā atbilde');
insert into emoji_reactions (post_id, user_id, emoji) values ('18000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000002', '🔥');
insert into emoji_reactions (comment_id, user_id, emoji) values ('18000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000002', '🔥');
select attachment_visible('a0000000-0000-0000-0000-000000000061', null) and attachment_visible('a0000000-0000-0000-0000-000000000061', '00000000-0000-0000-0000-000000000002')
   and attachment_visible('a0000000-0000-0000-0000-000000000062', '00000000-0000-0000-0000-000000000002') as live_visible_ok;
select soft_delete_post('18000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000006') is not null as post_deleted_ok,
       soft_delete_post('18000000-0000-0000-0000-0000000000f4', '00000000-0000-0000-0000-000000000006') is not null as file_post_deleted_ok,
       soft_delete_comment('18000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000006') is not null as comment_deleted_ok;
select not attachment_visible('a0000000-0000-0000-0000-000000000061', null) as guest_hidden_ok,
       not attachment_visible('a0000000-0000-0000-0000-000000000061', '00000000-0000-0000-0000-000000000002') as member_hidden_ok,
       attachment_visible('a0000000-0000-0000-0000-000000000061', '00000000-0000-0000-0000-000000000001') as admin_sees_ok,
       attachment_visible('a0000000-0000-0000-0000-000000000061', '00000000-0000-0000-0000-000000000006') as uploader_sees_ok,
       not attachment_visible('a0000000-0000-0000-0000-000000000062', '00000000-0000-0000-0000-000000000002') as comment_file_of_deleted_post_hidden_ok;
select not exists (select 1 from public_posts where id = '18000000-0000-0000-0000-0000000000f1') as view_post_hidden_ok,
       exists (select 1 from public_posts where id = '18000000-0000-0000-0000-0000000000f3' and reply_count = 1) as view_reply_count_ok,
       not exists (select 1 from public_comments where id in ('18000000-0000-0000-0000-0000000000e1', '18000000-0000-0000-0000-0000000000e3')) as view_comments_hidden_ok,
       exists (select 1 from public_comments where post_id = '18000000-0000-0000-0000-0000000000f3') as view_live_comment_ok,
       not exists (select 1 from public_emoji_reactions where post_id = '18000000-0000-0000-0000-0000000000f1' or comment_id = '18000000-0000-0000-0000-0000000000e1') as view_reactions_hidden_ok;
rollback;

\echo '119. v18 rls fails ar Supabase lomām: tieša DELETE 42501; autors dzēš caur rpc un tēmu vairs neredz; deleted_at = null 42501; biedrs neredz izdzēstas tēmas atbildes un balsis; globālais administrators redz un izskata ziņojumu; parastam lietotājam rpc_moderate_report P0001; anon rpc 42501'
-- Lokāli auth shēmas un rls.sql nav. Maketi: auth.uid() no request.jwt.claim.sub, palīgfunkcijas kā rls.sql un v2_rls.
-- Tiesības un politikas, ko Supabase jau dod (noklusējuma grant, rls.sql delete_post/delete_comment), lai v18 fails tās noņem.
begin;
select pg_temp.v18_fixture();
insert into votes (post_id, user_id, value) values ('18000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000002', 1);
insert into reports (id, reporter_id, target_type, target_id, reason)
values ('18000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-000000000007', 'post', '18000000-0000-0000-0000-0000000000f3', 'Ziņojums RLS testam');
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated;
create or replace function public.require_uid() returns uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Vispirms ienāc';
  end if;
  return auth.uid();
end $$;
create or replace function public.is_global_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_global_admin from profiles where id = auth.uid()), false)
$$;
create or replace function public.is_club_admin(p_club uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_global_admin() or exists (select 1 from club_members where club_id = p_club and user_id = auth.uid() and role = 'admin')
$$;
create or replace function public.is_member(p_club uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from club_members where club_id = p_club and user_id = auth.uid())
$$;
create or replace function public.can_read_club(p_club uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from clubs where id = p_club and visibility = 'public') or is_member(p_club) or is_global_admin()
$$;
alter table posts enable row level security;
alter table comments enable row level security;
alter table votes enable row level security;
grant select, delete on posts, comments, votes to authenticated;
grant update (title, body, tags) on posts to authenticated;
create policy delete_post on posts for delete to authenticated using (author_id = auth.uid() or is_club_admin(club_id));
create policy delete_comment on comments for delete to authenticated using (author_id = auth.uid() or is_global_admin());
create policy edit_post on posts for update to authenticated using (author_id = auth.uid() or is_club_admin(club_id));
\ir migrations/20261208090100_v18_soft_delete_rls.sql
create temp table r119 (label text, state text);
grant insert, select on r119 to anon, authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000006', true);
set local role authenticated;
insert into r119 values
  ('delete_own_post', pg_temp.try_sql($$delete from posts where id = '18000000-0000-0000-0000-0000000000f1'$$)),
  ('delete_own_comment', pg_temp.try_sql($$delete from comments where id = '18000000-0000-0000-0000-0000000000e1'$$)),
  ('set_deleted_at', pg_temp.try_sql($$update posts set deleted_at = now() where id = '18000000-0000-0000-0000-0000000000f1'$$)),
  ('rpc_delete_foreign', pg_temp.try_msg($$select rpc_delete_post('18000000-0000-0000-0000-0000000000f3')$$)),
  ('rpc_moderate_user', pg_temp.try_msg($$select rpc_moderate_report('18000000-0000-0000-0000-000000000011', 'remove')$$)),
  ('core_direct', pg_temp.try_sql($$select soft_delete_post('18000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-000000000003')$$));
select rpc_delete_post('18000000-0000-0000-0000-0000000000f1') is not null as author_rpc_ok;
select count(*) = 0 as author_no_longer_sees_ok from posts where id = '18000000-0000-0000-0000-0000000000f1';
insert into r119 values
  ('undelete', pg_temp.try_sql($$update posts set deleted_at = null where id = '18000000-0000-0000-0000-0000000000f1'$$));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
select (select count(*) from posts where id = '18000000-0000-0000-0000-0000000000f1') = 0
   and (select count(*) from comments where post_id = '18000000-0000-0000-0000-0000000000f1') = 0
   and (select count(*) from votes where post_id = '18000000-0000-0000-0000-0000000000f1') = 0
   and (select count(*) from posts where id = '18000000-0000-0000-0000-0000000000f3') = 1 as member_hides_deleted_ok;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
select (select count(*) from posts where id = '18000000-0000-0000-0000-0000000000f1') = 1
   and (select count(*) from comments where post_id = '18000000-0000-0000-0000-0000000000f1') = 1 as admin_sees_deleted_ok;
select rpc_moderate_report('18000000-0000-0000-0000-000000000011', 'remove')->>'status' = 'resolved' as admin_moderates_ok;
reset role;
select set_config('request.jwt.claim.sub', '', true);
set local role anon;
insert into r119 values
  ('anon_rpc_delete', pg_temp.try_sql($$select rpc_delete_post('18000000-0000-0000-0000-0000000000f3')$$)),
  ('anon_rpc_moderate', pg_temp.try_sql($$select rpc_moderate_report('18000000-0000-0000-0000-000000000011', 'dismiss')$$));
select not exists (select 1 from public_posts where id = '18000000-0000-0000-0000-0000000000f1') as anon_view_hides_ok;
reset role;
select bool_and(state = '42501') and count(*) = 7 as denied_42501_ok
from r119 where label in ('delete_own_post', 'delete_own_comment', 'set_deleted_at', 'core_direct', 'undelete', 'anon_rpc_delete', 'anon_rpc_moderate');
select (select state from r119 where label = 'rpc_delete_foreign') = 'P0001 Tēmu dzēš autors vai grupas administrators' as foreign_rpc_ok,
       (select state from r119 where label = 'rpc_moderate_user') = 'P0001 Ziņojumus izskata tikai globālais administrators' as user_moderate_ok;
select (select count(*) from posts where id = '18000000-0000-0000-0000-0000000000f1') = 1
   and (select count(*) from comments where id = '18000000-0000-0000-0000-0000000000e1') = 1 as rows_kept_ok,
       (select deleted_by from posts where id = '18000000-0000-0000-0000-0000000000f3') = '00000000-0000-0000-0000-000000000001' as moderated_post_deleted_ok;
rollback;

\echo '120. v18b: izdzēstas ziņas teksts un GIF pāriet uz moderation_archive, ziņā null; izdzēstu ziņu nevar labot un atjaunot; dzīvu ziņu labot var'
begin;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000001', true);
insert into messages (id, channel_id, author_id, body)
select '18b00000-0000-0000-0000-000000000001', c.id, m.user_id, 'Slepens teksts testam'
from channels c join club_members m on m.club_id = c.club_id
where c.slug = 'cats' and c.club_id = (select id from clubs where slug = 'vtdt-web')
  and m.user_id <> '00000000-0000-0000-0000-000000000003'
order by m.user_id limit 1;
update messages set body = 'Labots teksts testam' where id = '18b00000-0000-0000-0000-000000000001';
select edited_at is not null as live_edit_ok from messages where id = '18b00000-0000-0000-0000-000000000001';
update messages set deleted_at = now() where id = '18b00000-0000-0000-0000-000000000001';
select body is null and gif_id is null and sticker_id is null as content_nulled_ok
from messages where id = '18b00000-0000-0000-0000-000000000001';
select count(*) = 1 and bool_and(body = 'Labots teksts testam')
   and bool_and(deleted_by = '00000000-0000-0000-0000-000000000001') as archived_ok
from moderation_archive where target_type = 'message' and target_id = '18b00000-0000-0000-0000-000000000001';
select pg_temp.try_sql($$update messages set body = 'Atpakaļ' where id = '18b00000-0000-0000-0000-000000000001'$$) = 'P0001' as edit_deleted_refused_ok,
       pg_temp.try_sql($$update messages set deleted_at = null where id = '18b00000-0000-0000-0000-000000000001'$$) = 'P0001' as undelete_refused_ok;
-- Otrreizēja dzēšana arhīvā rindu nedublē.
update messages set deleted_at = now() where id = '18b00000-0000-0000-0000-000000000001';
select count(*) = 1 as archive_once_ok from moderation_archive where target_id = '18b00000-0000-0000-0000-000000000001';
rollback;

\echo '121. v18c: ziņas dzēšana no tabulas izdzēš arī tās arhīva rindu'
begin;
insert into messages (id, channel_id, author_id, body)
select '18c00000-0000-0000-0000-000000000001', c.id, m.user_id, 'Arhīva tests'
from channels c join club_members m on m.club_id = c.club_id
where c.slug = 'cats' and c.club_id = (select id from clubs where slug = 'vtdt-web')
  and m.user_id <> '00000000-0000-0000-0000-000000000003'
order by m.user_id limit 1;
update messages set deleted_at = now() where id = '18c00000-0000-0000-0000-000000000001';
select count(*) = 1 as archived_ok from moderation_archive where target_id = '18c00000-0000-0000-0000-000000000001';
delete from messages where id = '18c00000-0000-0000-0000-000000000001';
select count(*) = 0 as cascade_ok from moderation_archive where target_id = '18c00000-0000-0000-0000-000000000001';
rollback;

-- ============================================================
-- v19 draugi un bloķēšana (supabase/migrations/20261208100000_v19_friends_core.sql un _rls.sql)
-- ============================================================
\echo '122. friend_request: jauns pieprasījums ir pending, responded_at null; atkārtots pieprasījums atgriež pending un rindu nedublē'
begin;
select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003') = 'pending' as first_pending_ok,
       friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003') = 'pending' as repeat_pending_ok;
select count(*) = 1 and bool_and(status = 'pending' and responded_at is null) as one_pending_row_ok
from friendships where requester_id = '00000000-0000-0000-0000-000000000002';
rollback;

\echo '123. friend_request: pretējs pieprasījums apstiprina esošo (accepted), rinda viena; vēlreiz abos virzienos accepted'
begin;
select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003');
select friend_request('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002') = 'accepted' as reverse_accepts_ok;
select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003') = 'accepted' as already_friends_ok;
select count(*) = 1 and bool_and(status = 'accepted' and responded_at is not null and requester_id = '00000000-0000-0000-0000-000000000002') as one_accepted_row_ok
from friendships;
rollback;

\echo '124. friend_request sev: 22023; tieša rinda ar sevi: 23514'
begin;
select pg_temp.try_msg($$select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002')$$)
       = '22023 Sev draugu pieprasījumu sūtīt nevar' as self_request_refused_ok,
       pg_temp.try_sql($$insert into friendships (requester_id, addressee_id, status) values ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002', 'pending')$$) = '23514' as self_row_refused_ok;
rollback;

\echo '125. Pārim viena rinda: pretēja virziena rinda 23505; accepted bez responded_at 23514'
begin;
insert into friendships (requester_id, addressee_id, status) values ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003', 'pending');
select pg_temp.try_sql($$insert into friendships (requester_id, addressee_id, status) values ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002', 'pending')$$) = '23505' as reverse_duplicate_refused_ok,
       pg_temp.try_sql($$insert into friendships (requester_id, addressee_id, status) values ('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000005', 'accepted')$$) = '23514' as accepted_without_time_refused_ok;
rollback;

\echo '126. Bloks (v19b): bloķētais saņem pending bez rindas; bloķētājs P0002 ar to pašu tekstu kā nezināmam lietotājam; tieša rinda arī P0002 (trigeris)'
begin;
select block_user('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003');
select pg_temp.try_msg($$select friend_request('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002')$$) as blocked_msg,
       pg_temp.try_msg($$select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003')$$) as blocker_msg,
       pg_temp.try_msg($$select friend_request('00000000-0000-0000-0000-000000000002', gen_random_uuid())$$) as unknown_msg
\gset
select friend_request('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000002') = 'pending' as blocked_gets_pending_ok;
select :'blocker_msg' = 'P0002 Lietotājs nav atrasts' and :'blocker_msg' = :'unknown_msg' as same_generic_error_ok;
select pg_temp.try_sql($$insert into friendships (requester_id, addressee_id, status) values ('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002', 'pending')$$) = 'P0002' as direct_row_refused_ok;
select count(*) = 0 as no_blocked_rows_ok from friendships where '00000000-0000-0000-0000-000000000003' in (requester_id, addressee_id);
rollback;

\echo '127. block_user izdzēš draudzību, otrreiz bloķēt drīkst (viena rinda); unblock_user noņem bloku, pēc tam pieprasīt var'
begin;
select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003');
select friend_request('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002');
select block_user('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002');
select block_user('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002');
select count(*) = 0 as friendship_removed_ok from friendships;
select count(*) = 1 as one_block_ok from user_blocks where blocker_id = '00000000-0000-0000-0000-000000000003';
select pg_temp.try_sql($$select block_user('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003')$$) = '22023' as self_block_refused_ok;
select unblock_user('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002');
select count(*) = 0 as unblocked_ok from user_blocks;
select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003') = 'pending' as request_after_unblock_ok;
rollback;

\echo '128. friend_respond: tikai adresāts; svešs vai pats sūtītājs P0002; apstiprina ar responded_at; noraidīšana dzēš rindu; friend_remove atsauc'
begin;
select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003');
select pg_temp.try_msg($$select friend_respond('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000002', true)$$) = 'P0002 Pieprasījums nav atrasts' as stranger_refused_ok,
       pg_temp.try_msg($$select friend_respond('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003', true)$$) = 'P0002 Pieprasījums nav atrasts' as requester_refused_ok;
select count(*) = 1 as still_pending_ok from friendships where status = 'pending';
select friend_respond('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002', true);
select count(*) = 1 as accepted_ok from friendships where status = 'accepted' and responded_at is not null;
select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000004');
select friend_respond('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000002', false);
select count(*) = 0 as declined_deleted_ok from friendships where addressee_id = '00000000-0000-0000-0000-000000000004';
select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000005');
select friend_remove('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000005');
select friend_remove('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002');
select count(*) = 0 as removed_ok from friendships;
rollback;

\echo '129. Ātruma limits: 20 jauni pieprasījumi stundā der, 21. P0001 ar tekstu latviski; vecāki par stundu neskaitās'
begin;
insert into profiles (id, username)
select ('19000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid, 'draugs-' || n from generate_series(1, 21) n;
select bool_and(friend_request('00000000-0000-0000-0000-000000000002', ('19000000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid) = 'pending') as twenty_ok
from generate_series(1, 20) n;
select pg_temp.try_msg($$select friend_request('00000000-0000-0000-0000-000000000002', '19000000-0000-0000-0000-000000000021')$$)
       = 'P0001 Pārāk daudz draugu pieprasījumu. Pamēģini pēc stundas.' as twenty_first_refused_ok;
update friendships set created_at = now() - interval '2 hours' where requester_id = '00000000-0000-0000-0000-000000000002';
-- No v19b limits skaita žurnālu, tāpēc arī tā rindas kļūst vecākas par stundu.
update friend_request_log set created_at = now() - interval '2 hours' where requester_id = '00000000-0000-0000-0000-000000000002';
select friend_request('00000000-0000-0000-0000-000000000002', '19000000-0000-0000-0000-000000000021') = 'pending' as after_hour_ok;
rollback;

\echo '130. v19 rls: bloķētais neredz bloķētāja draugus; trešais redz citu accepted, bet ne pending; dalībnieks redz savu pending; user_blocks redz tikai bloķētājs; anon 42501'
-- Lokāli auth shēmas nav. Maketi kā testā 109.
begin;
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated;
create or replace function public.require_uid() returns uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Vispirms ienāc';
  end if;
  return auth.uid();
end $$;
\ir migrations/20261208100100_v19_friends_rls.sql
-- anna(2)-janis(3) un anna(2)-elza(4) accepted, karlis(5)->marta(6) pending, janis(3)-marta(6) accepted. anna bloķē edgaru(7).
select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003');
select friend_request('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002');
select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000004');
select friend_request('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000002');
select friend_request('00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000006');
select friend_request('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000006');
select friend_request('00000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000003');
select block_user('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000007');
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000007', true);
select count(*) filter (where '00000000-0000-0000-0000-000000000002' in (requester_id, addressee_id)) = 0 as blocked_sees_no_blocker_friends_ok,
       count(*) = 1 as blocked_sees_unrelated_accepted_ok
from friendships;
select count(*) = 0 as blocked_sees_no_blocks_ok from user_blocks;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000004', true);
select count(*) = 3 and count(*) filter (where status = 'pending') = 0 as third_sees_accepted_only_ok from friendships;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000006', true);
select count(*) filter (where status = 'pending') = 1 as participant_sees_own_pending_ok from friendships;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
select count(*) = 1 as blocker_sees_own_block_ok from user_blocks;
select pg_temp.try_sql($$select is_blocked_by('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000007')$$) = '42501' as helper_not_callable_ok;
reset role;
select set_config('request.jwt.claim.sub', '', true);
set local role anon;
select pg_temp.try_sql($$select 1 from friendships$$) = '42501' and pg_temp.try_sql($$select 1 from user_blocks$$) = '42501' as anon_denied_ok;
reset role;
rollback;

\echo '131. v19 rls: tieša rakstīšana 42501; core funkcijas pārlūkam 42501; rpc_friend_respond svešam pieprasījumam P0002; rpc darbojas; anon rpc 42501'
begin;
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated;
create or replace function public.require_uid() returns uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Vispirms ienāc';
  end if;
  return auth.uid();
end $$;
\ir migrations/20261208100100_v19_friends_rls.sql
select friend_request('00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000006');
create temp table r131 (label text, state text);
grant insert, select on r131 to anon, authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000004', true);
insert into r131 values
  ('insert_accepted', pg_temp.try_sql($$insert into friendships (requester_id, addressee_id, status, responded_at) values ('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000003', 'accepted', now())$$)),
  ('update_status', pg_temp.try_sql($$update friendships set status = 'accepted', responded_at = now()$$)),
  ('delete_rows', pg_temp.try_sql($$delete from friendships$$)),
  ('insert_block', pg_temp.try_sql($$insert into user_blocks (blocker_id, blocked_id) values ('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000003')$$)),
  ('core_request', pg_temp.try_sql($$select friend_request('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004')$$)),
  ('core_respond', pg_temp.try_sql($$select friend_respond('00000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000005', true)$$)),
  ('core_block', pg_temp.try_sql($$select block_user('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000004')$$)),
  ('rpc_respond_foreign', pg_temp.try_msg($$select rpc_friend_respond('00000000-0000-0000-0000-000000000005', true)$$));
select rpc_friend_request('00000000-0000-0000-0000-000000000003') = 'pending' as rpc_request_ok;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000003', true);
select rpc_friend_respond('00000000-0000-0000-0000-000000000004', true);
select count(*) = 1 as rpc_accept_ok from friendships where status = 'accepted';
reset role;
select set_config('request.jwt.claim.sub', '', true);
set local role anon;
insert into r131 values
  ('anon_request', pg_temp.try_sql($$select rpc_friend_request('00000000-0000-0000-0000-000000000003')$$)),
  ('anon_block', pg_temp.try_sql($$select rpc_block_user('00000000-0000-0000-0000-000000000003')$$));
reset role;
select bool_and(state = '42501') and count(*) = 9 as denied_42501_ok from r131 where label <> 'rpc_respond_foreign';
select state = 'P0002 Pieprasījums nav atrasts' as rpc_respond_foreign_ok from r131 where label = 'rpc_respond_foreign';
select (select status from friendships where requester_id = '00000000-0000-0000-0000-000000000005') = 'pending' as foreign_request_intact_ok,
       (select count(*) from user_blocks) = 0 as no_blocks_ok;
rollback;

\echo '132. Profila dzēšana izdzēš draudzības un blokus (cascade, demo dzēšanai is_demo nav vajadzīgs)'
begin;
insert into profiles (id, username, is_demo) values ('00000000-0000-0000-0000-0000000000d2', 'demo-draugs', true);
select friend_request('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-000000000002');
select block_user('00000000-0000-0000-0000-0000000000d2', '00000000-0000-0000-0000-000000000003');
select delete_demo_data() is not null as demo_deleted_ok;
select (select count(*) from friendships) = 0 and (select count(*) from user_blocks) = 0 as cascade_ok;
rollback;

-- ============================================================
-- v19b draugu drošība (supabase/migrations/20261208100200_v19b_friends_hardening_core.sql un _rls.sql)
-- ============================================================
\echo '133. v19b: adresāts bloķējis sūtītāju: friend_request atgriež pending, rindas nav, žurnālā viena rinda; otrreiz 24 h kļūda kā pēc noraidīšanas'
begin;
select block_user('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003');
select friend_request('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002') = 'pending' as silent_pending_ok;
select count(*) = 0 as no_friendship_row_ok from friendships;
select count(*) = 1 as logged_ok from friend_request_log
where requester_id = '00000000-0000-0000-0000-000000000003' and addressee_id = '00000000-0000-0000-0000-000000000002';
select pg_temp.try_msg($$select friend_request('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002')$$)
       = 'P0001 Šim cilvēkam pieprasījumu varēsi sūtīt rīt.' as repeat_like_decline_ok;
select pg_temp.try_msg($$select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003')$$)
       = 'P0002 Lietotājs nav atrasts' as blocker_still_error_ok;
rollback;

\echo '134. v19b: sūtīšana un atsaukšana pēc kārtas 20 cilvēkiem der, 21. sūtīšana P0001; žurnāla rindas vecākas par stundu neskaitās'
begin;
insert into profiles (id, username)
select ('19b00000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid, 'draugs-b' || n from generate_series(1, 21) n;
do $$
begin
  for n in 1..20 loop
    if friend_request('00000000-0000-0000-0000-000000000002', ('19b00000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid) <> 'pending' then
      raise exception 'loop % not pending', n;
    end if;
    perform friend_remove('00000000-0000-0000-0000-000000000002', ('19b00000-0000-0000-0000-0000000000' || lpad(n::text, 2, '0'))::uuid);
  end loop;
end $$;
select count(*) = 0 as all_cancelled_ok from friendships where requester_id = '00000000-0000-0000-0000-000000000002';
select count(*) = 20 as twenty_logged_ok from friend_request_log where requester_id = '00000000-0000-0000-0000-000000000002';
select pg_temp.try_msg($$select friend_request('00000000-0000-0000-0000-000000000002', '19b00000-0000-0000-0000-000000000021')$$)
       = 'P0001 Pārāk daudz draugu pieprasījumu. Pamēģini pēc stundas.' as twenty_first_refused_ok;
update friend_request_log set created_at = now() - interval '2 hours' where requester_id = '00000000-0000-0000-0000-000000000002';
select friend_request('00000000-0000-0000-0000-000000000002', '19b00000-0000-0000-0000-000000000021') = 'pending' as after_hour_ok;
rollback;

\echo '135. v19b: tam pašam adresātam reizi 24 h pēc noraidīšanas un atsaukšanas; pēc 24 h der; pēc apstiprinātas draudzības der uzreiz; rindas vecākas par 2 dienām dzēstas'
begin;
select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003');
select friend_respond('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002', false);
select pg_temp.try_msg($$select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003')$$)
       = 'P0001 Šim cilvēkam pieprasījumu varēsi sūtīt rīt.' as after_decline_refused_ok;
select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000004');
select friend_remove('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000004');
select pg_temp.try_msg($$select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000004')$$)
       = 'P0001 Šim cilvēkam pieprasījumu varēsi sūtīt rīt.' as after_cancel_refused_ok;
update friend_request_log set created_at = now() - interval '25 hours' where addressee_id = '00000000-0000-0000-0000-000000000003';
select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003') = 'pending' as after_day_ok;
select friend_request('00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000006');
select friend_respond('00000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000005', true);
select friend_remove('00000000-0000-0000-0000-000000000006', '00000000-0000-0000-0000-000000000005');
select friend_request('00000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000006') = 'pending' as after_accepted_ok;
insert into friend_request_log (requester_id, addressee_id, created_at)
values ('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000007', now() - interval '3 days');
select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000006');
select count(*) = 0 as old_rows_cleaned_ok from friend_request_log where created_at < now() - interval '2 days';
rollback;

\echo '136. v19b rls: friend_request_log lietotājam un anon 42501; public.vaibo_friendship_visible nav, private versija anon nav; politika joprojām slēpj bloķētāja draugus; core funkcijas authenticated 42501'
begin;
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated;
create or replace function public.require_uid() returns uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Vispirms ienāc';
  end if;
  return auth.uid();
end $$;
\ir migrations/20261208100100_v19_friends_rls.sql
\ir migrations/20261208100300_v19b_friends_hardening_rls.sql
select to_regprocedure('public.vaibo_friendship_visible(uuid, uuid)') is null as public_helper_dropped_ok,
       to_regprocedure('private.vaibo_friendship_visible(uuid, uuid)') is not null as private_helper_ok,
       not has_function_privilege('anon', 'private.vaibo_friendship_visible(uuid, uuid)', 'execute') as anon_no_helper_ok,
       not has_schema_privilege('anon', 'private', 'usage') as anon_no_private_schema_ok,
       not has_table_privilege('authenticated', 'friend_request_log', 'select') as no_log_grant_ok,
       (select relrowsecurity from pg_class where oid = 'friend_request_log'::regclass) as log_rls_on_ok,
       (select count(*) = 0 from pg_policies where tablename = 'friend_request_log') as log_no_policies_ok;
select friend_request('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000003');
select friend_request('00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000002');
select block_user('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000007');
create temp table r136 (label text, state text);
grant insert, select on r136 to anon, authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000007', true);
select count(*) = 0 as blocked_sees_no_blocker_friends_ok from friendships;
insert into r136 values
  ('log_read', pg_temp.try_sql($$select 1 from friend_request_log$$)),
  ('log_insert', pg_temp.try_sql($$insert into friend_request_log (requester_id, addressee_id) values ('00000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000002')$$)),
  ('log_delete', pg_temp.try_sql($$delete from friend_request_log$$)),
  ('core_request', pg_temp.try_sql($$select friend_request('00000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000004')$$)),
  ('core_log_accept', pg_temp.try_sql($$select vaibo_log_accept('00000000-0000-0000-0000-000000000007', '00000000-0000-0000-0000-000000000004')$$));
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000004', true);
select count(*) = 1 as third_sees_accepted_ok from friendships;
reset role;
select set_config('request.jwt.claim.sub', '', true);
set local role anon;
insert into r136 values
  ('anon_log_read', pg_temp.try_sql($$select 1 from friend_request_log$$)),
  ('anon_core_request', pg_temp.try_sql($$select friend_request('00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000003')$$)),
  ('anon_helper', pg_temp.try_sql($$select private.vaibo_friendship_visible('00000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002')$$));
reset role;
select bool_and(state = '42501') and count(*) = 8 as denied_42501_ok from r136;
select count(*) = 1 as log_untouched_ok from friend_request_log;
rollback;

-- ============================================================
-- v20 projektu limiti (supabase/migrations/20261208180000_v20_ship_limits_core.sql un _rls.sql)
-- ============================================================
-- Lietotāji: v20-anna (e1) un v20-janis (e2) bez projektiem. Katrs tests savā transakcijā.

\echo '137. Projekti: 3 vienā Rīgas dienā der, 4. P0001 ar hint ship_daily_limit; demo rindas neskaitās; vakardienas (Rīgā 23:59) neskaitās'
begin;
insert into profiles (id, username) values
  ('00000000-0000-0000-0000-0000000000e1', 'v20-anna'),
  ('00000000-0000-0000-0000-0000000000e2', 'v20-janis');
insert into ships (user_id, title, repo_url, is_demo, created_at) values
  ('00000000-0000-0000-0000-0000000000e1', 'Demo projekts', 'https://github.com/v20/demo', true, now()),
  ('00000000-0000-0000-0000-0000000000e1', 'Vakardienas projekts', 'https://github.com/v20/vakar', false,
   (vaibo_today()::timestamp at time zone 'Europe/Riga') - interval '1 minute');
select pg_temp.try_sql($$insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-0000000000e1', 'Pirmais', 'https://github.com/v20/a')$$) = 'ok'
   and pg_temp.try_sql($$insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-0000000000e1', 'Otrais', 'https://github.com/v20/b')$$) = 'ok'
   and pg_temp.try_sql($$insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-0000000000e1', 'Trešais', 'https://github.com/v20/c')$$) = 'ok' as three_ok;
select pg_temp.try_msg($$insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-0000000000e1', 'Ceturtais', 'https://github.com/v20/d')$$)
       = 'P0001 Šodien jau ir iesniegti 3 projekti. Nākamo varēsi iesniegt rīt.' as fourth_rejected_ok;
create or replace function pg_temp.try_hint(p_sql text) returns text
language plpgsql as $$
declare v_hint text;
begin
  execute p_sql;
  return 'ok';
exception when others then
  get stacked diagnostics v_hint = pg_exception_hint;
  return v_hint;
end $$;
select pg_temp.try_hint($$insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-0000000000e1', 'Ceturtais', 'https://github.com/v20/d')$$) = 'ship_daily_limit' as hint_ok;
select vaibo_ships_today('00000000-0000-0000-0000-0000000000e1') = 3 as count_today_ok,
       (select count(*) from ships where user_id = '00000000-0000-0000-0000-0000000000e1') = 5 as rows_ok,
       pg_temp.try_sql($$insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-0000000000e2', 'Cits cilvēks', 'https://github.com/v20/d')$$) = 'ok' as other_user_ok,
       pg_temp.try_sql($$insert into ships (user_id, title, repo_url, is_demo) values ('00000000-0000-0000-0000-0000000000e1', 'Demo pēc limita', 'https://github.com/v20/demo2', true)$$) = 'ok' as demo_bypass_ok;
rollback;

\echo '138. Projekti: tas pats repo_url no viena lietotāja 23505 (arī ar lieliem burtiem un galotni .git); cits lietotājs to pašu var; noraidīts projekts arī skaitās'
begin;
insert into profiles (id, username) values
  ('00000000-0000-0000-0000-0000000000e1', 'v20-anna'),
  ('00000000-0000-0000-0000-0000000000e2', 'v20-janis');
insert into ships (user_id, title, repo_url, status) values ('00000000-0000-0000-0000-0000000000e1', 'Noraidīts', 'https://github.com/v20/bots', 'rejected');
select array[
         pg_temp.try_sql($$insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-0000000000e1', 'Atkal', 'https://github.com/v20/bots')$$),
         pg_temp.try_sql($$insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-0000000000e1', 'Atkal', 'https://github.com/V20/Bots')$$),
         pg_temp.try_sql($$insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-0000000000e1', 'Atkal', 'https://github.com/v20/bots.git')$$)]
       = array['23505','23505','23505'] as duplicate_rejected_ok;
select pg_temp.try_msg($$insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-0000000000e1', 'Atkal', 'https://github.com/v20/bots')$$)
       like '23505 %ships_user_repo_unique%' as constraint_name_ok;
select pg_temp.try_sql($$insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-0000000000e2', 'Jāņa kopija', 'https://github.com/v20/bots')$$) = 'ok' as other_user_same_repo_ok,
       vaibo_ships_today('00000000-0000-0000-0000-0000000000e1') = 1 as rejected_counts_ok;
rollback;

\echo '139. Projekti: slikta adrese joprojām 23514, ne 23505 un ne P0001 (CHECK pirms unikālā indeksa); vaibo_repo_key'
begin;
insert into profiles (id, username) values ('00000000-0000-0000-0000-0000000000e1', 'v20-anna');
insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-0000000000e1', 'Labs', 'https://github.com/v20/x');
select pg_temp.try_sql($$insert into ships (user_id, title, repo_url, demo_url) values ('00000000-0000-0000-0000-0000000000e1', 'Labs', 'https://github.com/v20/x', 'javascript:alert(1)')$$) = '23514' as check_first_ok,
       vaibo_repo_key('https://github.com/Elza/Bots.GIT/') = 'https://github.com/elza/bots'
   and vaibo_repo_key('https://github.com/elza/git') = 'https://github.com/elza/git' as repo_key_ok;
rollback;

\echo '140. v20 rls: rpc_ships_left_today authenticated 3, 2, 0; anon 42501; vaibo_ships_today un trigera funkcija pārlūkam 42501'
begin;
insert into profiles (id, username) values ('00000000-0000-0000-0000-0000000000e1', 'v20-anna');
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated;
create or replace function public.require_uid() returns uuid
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then
    raise exception 'Vispirms ienāc';
  end if;
  return auth.uid();
end $$;
\ir migrations/20261208180100_v20_ship_limits_rls.sql
\ir migrations/20261208180300_v20b_ship_limits_hardening_rls.sql
create temp table r140 (label text, state text);
grant insert, select on r140 to anon, authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', true);
set local role authenticated;
select rpc_ships_left_today() = 3 as left_three_ok;
reset role;
insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-0000000000e1', 'Viens', 'https://github.com/v20/1');
set local role authenticated;
select rpc_ships_left_today() = 2 as left_two_ok;
reset role;
insert into ships (user_id, title, repo_url) values
  ('00000000-0000-0000-0000-0000000000e1', 'Divi', 'https://github.com/v20/2'),
  ('00000000-0000-0000-0000-0000000000e1', 'Trīs', 'https://github.com/v20/3');
set local role authenticated;
select rpc_ships_left_today() = 0 as left_zero_ok;
insert into r140 values
  ('count_foreign', pg_temp.try_sql($$select vaibo_ships_today('00000000-0000-0000-0000-000000000002')$$));
reset role;
select set_config('request.jwt.claim.sub', '', true);
set local role anon;
insert into r140 values
  ('anon_rpc', pg_temp.try_sql($$select rpc_ships_left_today()$$)),
  ('anon_count', pg_temp.try_sql($$select vaibo_ships_today('00000000-0000-0000-0000-0000000000e1')$$));
reset role;
select bool_and(state = '42501') and count(*) = 3 as denied_42501_ok from r140;
select not has_function_privilege('authenticated', 'ships_guard_insert()', 'execute')
   and not has_function_privilege('authenticated', 'vaibo_ship_daily_limit()', 'execute')
   and not has_function_privilege('authenticated', 'vaibo_jwt_sub()', 'execute') as helpers_revoked_ok;
rollback;

\echo '141. v20b: svešs user_id 42501 pirms limita (arī ja svešajam jau 3); JWT no request.jwt.claims; 4 rindas vienā insert P0001 un 0 rindu; bez JWT pārbaude neattiecas'
begin;
insert into profiles (id, username) values
  ('00000000-0000-0000-0000-0000000000e1', 'v20-anna'),
  ('00000000-0000-0000-0000-0000000000e2', 'v20-janis');
insert into ships (user_id, title, repo_url)
select '00000000-0000-0000-0000-0000000000e2', 'Jāņa ' || g, 'https://github.com/v20/j' || g from generate_series(1, 3) g;
grant insert on ships to authenticated;
create temp table r141 (label text, state text);
grant insert, select on r141 to authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000000e1', true);
set local role authenticated;
insert into r141 values
  ('foreign_full', pg_temp.try_sql($$insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-0000000000e2', 'Svešs', 'https://github.com/v20/svess')$$)),
  ('foreign_empty', pg_temp.try_sql($$insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-000000000003', 'Svešs', 'https://github.com/v20/svess')$$)),
  ('bulk_four', pg_temp.try_sql($$insert into ships (user_id, title, repo_url) select '00000000-0000-0000-0000-0000000000e1', 'Masā ' || g, 'https://github.com/v20/m' || g from generate_series(1, 4) g$$));
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"00000000-0000-0000-0000-0000000000e1"}', true);
insert into r141 values
  ('claims_foreign', pg_temp.try_sql($$insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-0000000000e2', 'Svešs', 'https://github.com/v20/svess')$$)),
  ('claims_own', pg_temp.try_sql($$insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-0000000000e1', 'Savs', 'https://github.com/v20/savs')$$));
reset role;
select set_config('request.jwt.claims', '', true);
select string_agg(label || '=' || state, ', ' order by label) as states from r141;
select (select array_agg(state order by label) from r141)
       = array['P0001','42501','ok','42501','42501'] as states_ok;
select (select count(*) from ships where user_id = '00000000-0000-0000-0000-0000000000e1') = 1 as bulk_left_no_rows_ok,
       (select count(*) from ships where user_id = '00000000-0000-0000-0000-0000000000e2') = 3 as victim_untouched_ok,
       pg_temp.try_sql($$insert into ships (user_id, title, repo_url) values ('00000000-0000-0000-0000-000000000003', 'Serveris', 'https://github.com/v20/serv')$$) = 'ok' as no_jwt_ok;
rollback;

-- ============================================================
-- v21: Vaibiņa uzlīmes (BACKLOG 33). Sliekšņi pārējo uzlīmju skaitam: 1, 2, 4, 6, 8, 10.
-- ============================================================
create or replace function pg_temp.v21_vaibins(p_user uuid) returns text[]
language sql stable as $$
  select coalesce(array_agg(s.slug order by s.slug), '{}')
  from user_stickers us join stickers s on s.id = us.sticker_id
  where us.user_id = p_user and s.slug like 'vaibins-%'
$$;

\echo '142. v21: katalogā 6 Vaibiņa uzlīmes (2 parasta, 3 reta, 1 holo), bez Vaibo+ un animācijas, attēli /vaibins/; anon tās redz public_stickers'
begin;
\ir migrations/20261207100600_v5_public_stickers_rls.sql
select count(*) = 6 as six_ok,
       count(*) filter (where rarity = 'parasta') = 2
         and count(*) filter (where rarity = 'reta') = 3
         and count(*) filter (where rarity = 'holo') = 1 as rarity_ok,
       bool_and(not plus_only and not animated) as everyone_ok,
       bool_and(image_path = '/vaibins/' || substr(slug, 9) || '.svg') as image_ok
from stickers where slug like 'vaibins-%';
set local role anon;
select count(*) = 6 as anon_sees_six_ok from public_stickers where slug like 'vaibins-%';
reset role;
rollback;

\echo '143. v21: pirmā parastā uzlīme dod tikai vaibins-sveiks ar avotu vaibins'
begin;
insert into profiles (id, username) values ('00000000-0000-0000-0000-0000000021a1', 'v21-anna');
insert into user_stickers (user_id, sticker_id, source)
select '00000000-0000-0000-0000-0000000021a1', id, 'admin' from stickers where slug = 'kaktuss';
select pg_temp.v21_vaibins('00000000-0000-0000-0000-0000000021a1') = array['vaibins-sveiks'] as sveiks_only_ok,
       (select count(*) from user_stickers where user_id = '00000000-0000-0000-0000-0000000021a1') = 2 as two_rows_ok,
       (select us.source from user_stickers us join stickers s on s.id = us.sticker_id
        where us.user_id = '00000000-0000-0000-0000-0000000021a1' and s.slug = 'vaibins-sveiks') = 'vaibins' as source_ok;
rollback;

\echo '144. v21: 3 uzlīmes dod sveiks un pamats, ceturtā pievieno mirklis; lēciens 0 -> 5 vienā insert dod tās pašas 3; 12 uzlīmes dod visas 6'
begin;
insert into profiles (id, username) values
  ('00000000-0000-0000-0000-0000000021a1', 'v21-anna'),
  ('00000000-0000-0000-0000-0000000021a2', 'v21-janis'),
  ('00000000-0000-0000-0000-0000000021a3', 'v21-elza');
create temp table v21_normal as
select id, row_number() over (order by slug) as n from stickers where slug not like 'vaibins-%';
insert into user_stickers (user_id, sticker_id, source) select '00000000-0000-0000-0000-0000000021a1', id, 'admin' from v21_normal where n = 1;
insert into user_stickers (user_id, sticker_id, source) select '00000000-0000-0000-0000-0000000021a1', id, 'admin' from v21_normal where n = 2;
insert into user_stickers (user_id, sticker_id, source) select '00000000-0000-0000-0000-0000000021a1', id, 'admin' from v21_normal where n = 3;
create temp table v21_three as select pg_temp.v21_vaibins('00000000-0000-0000-0000-0000000021a1') as slugs;
insert into user_stickers (user_id, sticker_id, source) select '00000000-0000-0000-0000-0000000021a1', id, 'admin' from v21_normal where n = 4;
insert into user_stickers (user_id, sticker_id, source) select '00000000-0000-0000-0000-0000000021a2', id, 'admin' from v21_normal where n <= 5;
insert into user_stickers (user_id, sticker_id, source) select '00000000-0000-0000-0000-0000000021a3', id, 'admin' from v21_normal where n <= 12;
select (select slugs from v21_three) = array['vaibins-pamats','vaibins-sveiks'] as three_ok,
       pg_temp.v21_vaibins('00000000-0000-0000-0000-0000000021a1') = array['vaibins-mirklis','vaibins-pamats','vaibins-sveiks'] as four_ok,
       pg_temp.v21_vaibins('00000000-0000-0000-0000-0000000021a2') = array['vaibins-mirklis','vaibins-pamats','vaibins-sveiks'] as jump_five_ok,
       cardinality(pg_temp.v21_vaibins('00000000-0000-0000-0000-0000000021a3')) = 6 as twelve_all_six_ok;
rollback;

\echo '145. v21: Vaibiņa uzlīme neiedarbina citas Vaibiņa uzlīmes un neskaitās slieksnī'
begin;
insert into profiles (id, username) values ('00000000-0000-0000-0000-0000000021a1', 'v21-anna');
select grant_sticker('00000000-0000-0000-0000-0000000021a1', 'vaibins-kapuce', 'admin') as kapuce_ok;
insert into user_stickers (user_id, sticker_id, source)
select '00000000-0000-0000-0000-0000000021a1', id, 'admin' from stickers where slug = 'vaibins-ups';
select (select count(*) from user_stickers where user_id = '00000000-0000-0000-0000-0000000021a1') = 2 as no_cascade_ok;
insert into user_stickers (user_id, sticker_id, source)
select '00000000-0000-0000-0000-0000000021a1', id, 'admin' from stickers where slug = 'kaktuss';
select pg_temp.v21_vaibins('00000000-0000-0000-0000-0000000021a1') = array['vaibins-kapuce','vaibins-sveiks','vaibins-ups'] as vaibins_not_counted_ok;
rollback;

\echo '146. v21: migrācijas atkārtota palaišana piešķir esošajam lietotājam ar 6 uzlīmēm 4 Vaibiņus; otrā palaišana neko nepievieno'
begin;
insert into profiles (id, username) values ('00000000-0000-0000-0000-0000000021a1', 'v21-anna');
alter table user_stickers disable trigger user_stickers_vaibins;
insert into user_stickers (user_id, sticker_id, source)
select '00000000-0000-0000-0000-0000000021a1', id, 'admin' from stickers where slug not like 'vaibins-%' order by slug limit 6;
alter table user_stickers enable trigger user_stickers_vaibins;
select cardinality(pg_temp.v21_vaibins('00000000-0000-0000-0000-0000000021a1')) = 0 as before_none_ok;
\ir migrations/20261208183000_v21_vaibins_stickers_core.sql
select pg_temp.v21_vaibins('00000000-0000-0000-0000-0000000021a1')
       = array['vaibins-mirklis','vaibins-muzika','vaibins-pamats','vaibins-sveiks'] as backfill_ok;
\ir migrations/20261208183000_v21_vaibins_stickers_core.sql
select (select count(*) from user_stickers where user_id = '00000000-0000-0000-0000-0000000021a1') = 10 as rerun_idempotent_ok,
       (select count(*) from stickers where slug like 'vaibins-%') = 6 as catalog_unchanged_ok;
rollback;

\echo '147. v21 rls: vaibo_grant_vaibins un sticker_on_sticker authenticated un anon 42501; nekas netiek piešķirts'
begin;
insert into profiles (id, username) values ('00000000-0000-0000-0000-0000000021a1', 'v21-anna');
alter table user_stickers disable trigger user_stickers_vaibins;
insert into user_stickers (user_id, sticker_id, source)
select '00000000-0000-0000-0000-0000000021a1', id, 'admin' from stickers where slug not like 'vaibins-%' order by slug limit 12;
alter table user_stickers enable trigger user_stickers_vaibins;
\ir migrations/20261208183100_v21_vaibins_stickers_rls.sql
create temp table r147 (label text, state text);
grant insert, select on r147 to anon, authenticated;
set local role authenticated;
insert into r147 values
  ('auth_grant', pg_temp.try_sql($$select vaibo_grant_vaibins('00000000-0000-0000-0000-0000000021a1')$$)),
  ('auth_trigger', pg_temp.try_sql($$select sticker_on_sticker()$$));
reset role;
set local role anon;
insert into r147 values
  ('anon_grant', pg_temp.try_sql($$select vaibo_grant_vaibins('00000000-0000-0000-0000-0000000021a1')$$));
reset role;
select string_agg(label || '=' || state, ', ' order by label) as states from r147;
select bool_and(state = '42501') and count(*) = 3 as denied_42501_ok from r147;
select not has_function_privilege('authenticated', 'vaibo_grant_vaibins(uuid)', 'execute')
   and not has_function_privilege('authenticated', 'sticker_on_sticker()', 'execute')
   and not has_function_privilege('anon', 'vaibo_grant_vaibins(uuid)', 'execute')
   and not has_function_privilege('anon', 'sticker_on_sticker()', 'execute') as revoked_ok;
select cardinality(pg_temp.v21_vaibins('00000000-0000-0000-0000-0000000021a1')) = 0 as nothing_granted_ok;
rollback;

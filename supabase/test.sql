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
\echo '15. Jaunai grupai automātiski tikai #čats (v28: forums tikai galvenajā grupai), seed grupām arī'
insert into clubs (slug, name) values ('testa-grupa', 'Testa grupa');
select count(*) = 1 and bool_and(slug = 'cats') as ok
from channels where club_id = (select id from clubs where slug = 'testa-grupa');
select count(*) = 3 as seed_ok from channels where club_id in (select id from clubs where slug in ('vaibo','vtdt-web'));

\echo '16. Tēma bez kanāla nonāk galvenās grupas forumā'
insert into posts (club_id, author_id, title, body, tags)
values ((select id from clubs where is_main), '00000000-0000-0000-0000-000000000002', 'Pirmā tēma', 'Sveiki visiem forumā', '{jautājums}');
select ch.kind = 'forum' and ch.club_id = p.club_id as ok
from posts p join channels ch on ch.id = p.channel_id where p.title = 'Pirmā tēma';

\echo '17. Tēma čata kanālā: jābūt kļūdai'
insert into posts (club_id, channel_id, author_id, title, body)
values ((select id from clubs where is_main),
        (select id from channels where slug = 'cats' and club_id = (select id from clubs where is_main)),
        '00000000-0000-0000-0000-000000000002', 'Nepareizs kanāls', 'x');

\echo '18. Ziņa foruma kanālā: jābūt kļūdai'
insert into messages (channel_id, author_id, body)
values ((select id from channels where slug = 'forums' and club_id = (select id from clubs where is_main)),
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
values ((select id from clubs where is_main), '00000000-0000-0000-0000-000000000099', 'Demo tēma', 'Demo tēmas teksts', '{pārējais}', true),
       ((select id from clubs where is_main), '00000000-0000-0000-0000-000000000002', 'Demo tēma 2', 'Demo tēmas teksts', '{pārējais}', true);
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

\echo '63. emoji_reaction_club: ziņa dod savu grupu (arī privātu), tēma un atbilde galveno grupu'
-- v28: privātu tēmu vairs nav. Privātās grupas gadījums tagad ir čata ziņa.
begin;
insert into clubs (slug, name, visibility) values ('emoji-privata', 'Emoji privātā', 'private');
insert into messages (channel_id, author_id, body)
values ((select id from channels where slug = 'cats' and club_id = (select id from clubs where slug = 'emoji-privata')),
        '00000000-0000-0000-0000-000000000002', 'Privātā ziņa');
insert into comments (post_id, author_id, body)
values ((select id from posts where title = 'Pirmā tēma'), '00000000-0000-0000-0000-000000000002', 'Galvenā atbilde');
select emoji_reaction_club((select id from messages where body = 'ziņa 1'), null, null) = (select id from clubs where slug = 'vtdt-web')
   and emoji_reaction_club(null, (select id from posts where title = 'Pirmā tēma'), null) = (select id from clubs where is_main)
   and emoji_reaction_club(null, null, (select id from comments where body = 'Galvenā atbilde')) = (select id from clubs where is_main)
   and emoji_reaction_club((select id from messages where body = 'Privātā ziņa'), null, null) = (select id from clubs where slug = 'emoji-privata')
   as reaction_club_ok;
rollback;

\echo '64. public_emoji_reactions: publiskās tēmas un atbildes skaits, bez ziņām, izdzēstas tēmas un user_id'
-- v28: privātu tēmu vairs nav. Slēptais gadījums tagad ir izdzēsta tēma galvenajā forumā.
begin;
insert into posts (club_id, author_id, title, body, tags)
values ((select id from clubs where is_main), '00000000-0000-0000-0000-000000000002', 'Slepena tēma', 'Tēmas teksts testam', '{pārējais}');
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
update posts set deleted_at = now() where title = 'Slepena tēma';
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
         'vaibo', '00000000-0000-0000-0000-000000000002', title, body, tags)) order by n)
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
-- v28: tēmas ir tikai galvenajā forumā. Atkārtotu failu atbildē pārbauda ar galvenās grupas failu.
insert into posts (club_id, author_id, title, body, tags)
select (select id from clubs where is_main), anna, 'Faila tēma', 'Tēma failu testam', array['jautājums'] from v14;
insert into attachments (id, uploader_id, club_id, path, file_name, mime_type, size_bytes)
select 'a0000000-0000-0000-0000-000000000002', anna, c.id, c.id || '/' || anna || '/' || gen_random_uuid() || '.txt', 'a.txt', 'text/plain', 10
from v14, clubs c where c.is_main;
insert into comments (post_id, author_id, body, attachment_id)
select id, '00000000-0000-0000-0000-000000000002', '', 'a0000000-0000-0000-0000-000000000002' from posts where title = 'Faila tēma';
select pg_temp.try_sql(format($$insert into messages (channel_id, author_id, attachment_id) values (%L, %L, 'a0000000-0000-0000-0000-000000000001')$$, chat, janis)) = 'P0001' as foreign_file_rejected_ok,
       pg_temp.try_sql(format($$insert into messages (channel_id, author_id, attachment_id) values (%L, %L, 'a0000000-0000-0000-0000-000000000001')$$, main_chat, anna)) = 'P0001' as other_club_rejected_ok
from v14;
select pg_temp.try_sql(format($$insert into messages (channel_id, author_id, attachment_id) values (%L, %L, 'a0000000-0000-0000-0000-000000000001')$$, chat, anna)) = 'ok' as file_only_message_ok
from v14;
select pg_temp.try_sql(format($$insert into messages (channel_id, author_id, body, attachment_id) values (%L, %L, 'vēlreiz', 'a0000000-0000-0000-0000-000000000001')$$, chat, anna)) in ('P0001', '23505') as reuse_in_message_rejected_ok,
       pg_temp.try_sql(format($$insert into comments (post_id, author_id, body, attachment_id) select id, %L, '', 'a0000000-0000-0000-0000-000000000002' from posts where title = 'Faila tēma'$$, anna)) = 'P0001' as reuse_in_comment_rejected_ok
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
-- v28: tēma ar failu ir galvenajā forumā, fails galvenās grupas mapē.
insert into attachments (id, uploader_id, club_id, path, file_name, mime_type, size_bytes, width, height)
select 'a0000000-0000-0000-0000-000000000023', marta, c.id, c.id || '/' || marta || '/' || gen_random_uuid() || '.jpg', 'foto.jpg', 'image/jpeg', 100, 10, 10
from v14, clubs c where c.is_main;
insert into posts (club_id, author_id, title, body, tags, attachment_id)
select c.id, marta, 'Publiska tēma ar failu', 'Publiskas tēmas fails', array['projekts'], 'a0000000-0000-0000-0000-000000000023'
from v14, clubs c where c.is_main;
select attachment_visible('a0000000-0000-0000-0000-000000000023', null) as public_post_guest_sees_ok,
       (select visibility from clubs where is_main) = 'public' as main_is_public_ok;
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
-- v28: visas tēmas ir galvenajā forumā (moderē tikai globālais administrators). Privātā grupa v18-priv paliek
-- kā grupa ar biedriem, tēmu tajā vairs nav.
-- P1 galvenais forums (marta), P2 galvenais forums (janis), P3 galvenais forums (janis). C1 uz P3 (marta), C2 uz P2 (anna), C3 uz P1 (karlis).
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
    ('18000000-0000-0000-0000-0000000000f1', (select id from clubs where is_main), '00000000-0000-0000-0000-000000000006', 'V18 tēma 1', 'Martas tēma galvenajā forumā', '{pārējais}'),
    ('18000000-0000-0000-0000-0000000000f2', (select id from clubs where is_main), '00000000-0000-0000-0000-000000000003', 'V18 tēma 2', 'Jāņa otrā tēma galvenajā forumā', '{pārējais}'),
    ('18000000-0000-0000-0000-0000000000f3', (select id from clubs where is_main), '00000000-0000-0000-0000-000000000003', 'V18 tēma 3', 'Jāņa tēma galvenajā forumā', '{pārējais}');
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
   and soft_delete_post('18000000-0000-0000-0000-0000000000f1', '00000000-0000-0000-0000-000000000001') = now() as repeat_returns_same_ok;
select deleted_by = '00000000-0000-0000-0000-000000000006' as deleted_by_kept_ok
from posts where id = '18000000-0000-0000-0000-0000000000f1';
select pg_temp.try_msg($$select soft_delete_post('18000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-000000000007')$$)
       = 'P0001 Tēmu dzēš autors vai grupas administrators' as stranger_rejected_ok,
       (select deleted_at is null from posts where id = '18000000-0000-0000-0000-0000000000f3') as stranger_target_unchanged_ok,
       pg_temp.try_msg($$select soft_delete_post('18000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-000000000006')$$)
       = 'P0001 Tēmu dzēš autors vai grupas administrators' as member_rejected_ok;
rollback;

\echo '111. soft_delete_post: galveno forumu moderē tikai globālais administrators; grupu administratori (vtdt-web anna, v18-priv marta) svešu tēmu dzēst nevar: P0001'
-- v28: agrāk grupas administrators dzēsa tēmas savas grupas forumā. Tagad tēmas ir galvenajā forumā.
begin;
select pg_temp.v18_fixture();
select pg_temp.try_msg($$select soft_delete_post('18000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-000000000006')$$)
       = 'P0001 Tēmu dzēš autors vai grupas administrators' as private_club_admin_rejected_ok,
       pg_temp.try_msg($$select soft_delete_post('18000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-000000000002')$$)
       = 'P0001 Tēmu dzēš autors vai grupas administrators' as public_club_admin_rejected_ok;
select soft_delete_post('18000000-0000-0000-0000-0000000000f3', '00000000-0000-0000-0000-000000000001') is not null as global_admin_post_ok;
select deleted_by = '00000000-0000-0000-0000-000000000001' as global_admin_recorded_ok from posts where id = '18000000-0000-0000-0000-0000000000f3';
select soft_delete_comment('18000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-000000000001') is not null as global_admin_ok;
rollback;

\echo '112. Neesoša tēma un atbilde: "nav atrasta"; bez lietotāja: "nav atrasta"; biedrs izdzēstai svešai tēmai: "nav atrasta"'
-- v28: privātu tēmu vairs nav, tāpēc pārbaude "nebiedrs privātā grupā saņem to pašu kļūdu" izņemta.
-- Privātas grupas ziņas un faila slēpšanu svešajam pārbauda 99 (private_outsider_blocked_ok) un 173.
begin;
select pg_temp.v18_fixture();
select pg_temp.try_msg($$select soft_delete_post(gen_random_uuid(), '00000000-0000-0000-0000-000000000007')$$) = 'P0001 Tēma nav atrasta' as post_not_found_text_ok,
       pg_temp.try_msg($$select soft_delete_comment(gen_random_uuid(), '00000000-0000-0000-0000-000000000007')$$) = 'P0001 Atbilde nav atrasta' as comment_not_found_text_ok,
       pg_temp.try_msg($$select soft_delete_post('18000000-0000-0000-0000-0000000000f2', null)$$) = 'P0001 Tēma nav atrasta' as no_user_ok;
select soft_delete_post('18000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-000000000003') is not null as author_deleted_ok;
select pg_temp.try_msg($$select soft_delete_post('18000000-0000-0000-0000-0000000000f2', '00000000-0000-0000-0000-000000000002')$$)
       = 'P0001 Tēma nav atrasta' as deleted_hidden_from_member_ok;
rollback;

\echo '113. soft_delete_comment: autors dzēš; svešs P0001; grupas administrators P0001, globālais var; izdzēstas tēmas atbildi svešs biedrs neatrod'
begin;
select pg_temp.v18_fixture();
select soft_delete_comment('18000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-000000000006') is not null as author_ok;
select deleted_by = '00000000-0000-0000-0000-000000000006' as recorded_ok from comments where id = '18000000-0000-0000-0000-0000000000e1';
select pg_temp.try_msg($$select soft_delete_comment('18000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-000000000007')$$)
       = 'P0001 Atbildi dzēš autors vai grupas administrators' as stranger_rejected_ok,
       (select deleted_at is null from comments where id = '18000000-0000-0000-0000-0000000000e3') as unchanged_ok;
select pg_temp.try_msg($$select soft_delete_comment('18000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-000000000003')$$)
       = 'P0001 Atbildi dzēš autors vai grupas administrators' as club_admin_rejected_ok;
select soft_delete_comment('18000000-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-000000000001') is not null as global_admin_ok;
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
       = 'P0001 Ziņojumus izskata tikai globālais administrators.' as captain_rejected_ok,
       pg_temp.try_msg($$select moderate_report('18000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'ban')$$)
       = 'P0001 Nezināma darbība.' as bad_action_ok,
       pg_temp.try_msg($$select moderate_report(gen_random_uuid(), '00000000-0000-0000-0000-000000000001', 'remove')$$)
       = 'P0001 Ziņojums nav atrasts.' as missing_report_ok;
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
       = 'P0001 Ziņojums jau ir atrisināts, saturs noņemts.' as dismiss_resolved_rejected_ok;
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
create temp table v18gc as select (select id from clubs where is_main) as club, '00000000-0000-0000-0000-000000000002'::uuid as anna;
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
where c.is_main;
-- Failu pievieno tikai izveidojot (v14), tāpēc P4 ar failu un tās atbilde C4 ar failu.
insert into posts (id, club_id, author_id, title, body, tags, attachment_id)
select '18000000-0000-0000-0000-0000000000f4', id, '00000000-0000-0000-0000-000000000006', 'V18 tēma 4', 'Martas tēma ar failu', '{pārējais}', 'a0000000-0000-0000-0000-000000000061'
from clubs where is_main;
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
       (select state from r119 where label = 'rpc_moderate_user') = 'P0001 Ziņojumus izskata tikai globālais administrators.' as user_moderate_ok;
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
-- v25d: labojums arhīvā saglabā iepriekšējo tekstu (deleted_by null), dzēšana pēdējo tekstu ar dzēsēju.
select count(*) = 2
   and count(*) filter (where body = 'Labots teksts testam' and deleted_by = '00000000-0000-0000-0000-000000000001') = 1
   and count(*) filter (where body = 'Slepens teksts testam' and deleted_by is null) = 1 as archived_ok
from moderation_archive where target_type = 'message' and target_id = '18b00000-0000-0000-0000-000000000001';
select pg_temp.try_sql($$update messages set body = 'Atpakaļ' where id = '18b00000-0000-0000-0000-000000000001'$$) = 'P0001' as edit_deleted_refused_ok,
       pg_temp.try_sql($$update messages set deleted_at = null where id = '18b00000-0000-0000-0000-000000000001'$$) = 'P0001' as undelete_refused_ok;
-- Otrreizēja dzēšana arhīvā rindu nedublē.
update messages set deleted_at = now() where id = '18b00000-0000-0000-0000-000000000001';
select count(*) = 2 as archive_once_ok from moderation_archive where target_id = '18b00000-0000-0000-0000-000000000001';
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

-- ============================================================
-- v22: klases, uzdevumi, iesniegumi, atgādinājumi, Classroom (BACKLOG 13).
-- pg_temp.u(nosaukums) dod testa ID: t skolotāja, s1 un s2 skolēni, o svešais (citas klases skolotājs),
-- admin globālais administrators, c1 klase, c2 parasta grupa, c3 cita klase, a1 uzdevums klasē c1.
-- ============================================================
create or replace function pg_temp.u(p text) returns uuid
language sql immutable as $$
  select (case p
    when 't'     then '00000000-0000-0000-0000-0000000022a1'
    when 's1'    then '00000000-0000-0000-0000-0000000022b1'
    when 's2'    then '00000000-0000-0000-0000-0000000022b2'
    when 'o'     then '00000000-0000-0000-0000-0000000022c1'
    when 'admin' then '00000000-0000-0000-0000-000000000001'
    when 'c1'    then '22000000-0000-0000-0000-0000000000c1'
    when 'c2'    then '22000000-0000-0000-0000-0000000000c2'
    when 'c3'    then '22000000-0000-0000-0000-0000000000c3'
    when 'a1'    then '22000000-0000-0000-0000-0000000000a1'
  end)::uuid
$$;

create or replace function pg_temp.v22_fixture() returns void
language plpgsql as $$
begin
  insert into profiles (id, username) values
    (pg_temp.u('t'), 'v22-skolotaja'), (pg_temp.u('s1'), 'v22-skolens-1'),
    (pg_temp.u('s2'), 'v22-skolens-2'), (pg_temp.u('o'), 'v22-svesais');
  insert into clubs (id, slug, name, kind, created_by) values
    (pg_temp.u('c1'), 'v22-klase', 'Programmēšana 2', 'class', pg_temp.u('t')),
    (pg_temp.u('c2'), 'v22-grupa', 'Parasta grupa', 'group', pg_temp.u('t')),
    (pg_temp.u('c3'), 'v22-cita-klase', 'Cita klase', 'class', pg_temp.u('o'));
  insert into club_members (club_id, user_id) values
    (pg_temp.u('c1'), pg_temp.u('s1')), (pg_temp.u('c1'), pg_temp.u('s2'));
  insert into assignments (id, club_id, title, due_at, created_by)
  values (pg_temp.u('a1'), pg_temp.u('c1'), 'Pirmais uzdevums', now() + interval '3 days', pg_temp.u('t'));
end $$;

-- Faila rinda: ceļš {grupa}/{augšupielādētājs}/{id}.txt kā v14.
create or replace function pg_temp.v22_file(p_id uuid, p_club uuid, p_uploader uuid) returns uuid
language sql as $$
  insert into attachments (id, uploader_id, club_id, path, file_name, mime_type, size_bytes)
  values (p_id, p_uploader, p_club, p_club::text || '/' || p_uploader::text || '/' || p_id::text || '.txt',
          'darbs.txt', 'text/plain', 10)
  returning id
$$;

\echo '148. v22 clubs.kind: noklusējums group; klase vienmēr private; kind maiņa P0001; galvenā grupa nevar būt klase 23514; klase uz public 23514'
begin;
select pg_temp.v22_fixture();
select (select kind from clubs where id = pg_temp.u('c2')) = 'group' as default_group_ok,
       (select kind from clubs where is_main) = 'group' as main_group_ok;
select pg_temp.try_sql($$insert into clubs (slug, name, kind, visibility) values ('v22-publiska', 'Publiska klase', 'class', 'public')$$) = 'ok'
   and (select visibility from clubs where slug = 'v22-publiska') = 'private' as class_forced_private_ok;
select pg_temp.try_msg($$update clubs set kind = 'group' where id = '22000000-0000-0000-0000-0000000000c1'$$)
       = 'P0001 Grupas veidu pēc izveides mainīt nevar.' as kind_immutable_ok,
       pg_temp.try_msg($$update clubs set kind = 'class' where id = '22000000-0000-0000-0000-0000000000c2'$$)
       = 'P0001 Grupas veidu pēc izveides mainīt nevar.' as group_to_class_ok,
       pg_temp.try_sql($$update clubs set kind = 'class' where is_main$$) = 'P0001' as main_update_ok,
       pg_temp.try_msg($$insert into clubs (slug, name, kind, is_main) values ('v22-galvena', 'Galvenā klase', 'class', true)$$)
       like '23514 %clubs_main_not_class%' as main_not_class_ok,
       pg_temp.try_msg($$update clubs set visibility = 'public' where id = '22000000-0000-0000-0000-0000000000c1'$$)
       like '23514 %clubs_class_private%' as class_stays_private_ok,
       pg_temp.try_sql($$insert into clubs (slug, name, kind) values ('v22-cits', 'Cits veids', 'kurss')$$) = '23514' as bad_kind_ok;
rollback;

\echo '149. v22 kanāli: klasei čats un uzdevumi (position 2); parastai grupai 1 kanāls (v28: bez foruma); assignments kanāls parastā grupā P0001'
begin;
select pg_temp.v22_fixture();
select (select array_agg(kind || ':' || slug || ':' || name || ':' || position order by position) from channels where club_id = pg_temp.u('c1'))
       = array['chat:cats:čats:0', 'assignments:uzdevumi:uzdevumi:2'] as class_channels_ok,
       (select count(*) from channels where club_id = pg_temp.u('c2')) = 1
   and not exists (select 1 from channels where club_id = pg_temp.u('c2') and kind = 'assignments') as group_one_channel_ok;
select pg_temp.try_msg($$insert into channels (club_id, kind, slug, name) values ('22000000-0000-0000-0000-0000000000c2', 'assignments', 'uzd', 'uzd')$$)
       = 'P0001 Uzdevumu kanāls ir tikai klases grupā.' as group_assignments_channel_rejected_ok,
       pg_temp.try_sql($$update channels set kind = 'assignments' where club_id = '22000000-0000-0000-0000-0000000000c2' and slug = 'cats'$$) = 'P0001' as group_kind_update_rejected_ok;
rollback;

\echo '150. v22 vaibo_is_teacher: klases administrators true, skolēns false, parastas grupas administrators false; sestais skolotājs kļūda'
begin;
select pg_temp.v22_fixture();
select vaibo_is_teacher(pg_temp.u('c1'), pg_temp.u('t')) as teacher_ok,
       not vaibo_is_teacher(pg_temp.u('c1'), pg_temp.u('s1')) as student_not_teacher_ok,
       not vaibo_is_teacher(pg_temp.u('c2'), pg_temp.u('t')) as group_admin_not_teacher_ok,
       not vaibo_is_teacher(pg_temp.u('c1'), pg_temp.u('o')) as outsider_not_teacher_ok;
insert into club_members (club_id, user_id, role)
select pg_temp.u('c1'), id, 'admin' from profiles where username in ('anna', 'janis', 'elza', 'karlis');
select pg_temp.try_msg($$update club_members set role = 'admin' where club_id = '22000000-0000-0000-0000-0000000000c1' and user_id = '00000000-0000-0000-0000-0000000022b1'$$)
       like '%5 admini%' as sixth_teacher_rejected_ok;
rollback;

\echo '151. v22 assignments noteikumi: parastā grupā P0001; virsraksts 2 un 141 zīme, http saite, svešs Classroom domēns, classroom bez work_id 23514; work_id klasē vienreiz 23505'
begin;
select pg_temp.v22_fixture();
select pg_temp.try_msg($$insert into assignments (club_id, title) values ('22000000-0000-0000-0000-0000000000c2', 'Grupas uzdevums')$$)
       = 'P0001 Uzdevumi ir tikai klases grupā.' as group_rejected_ok;
select array[
  pg_temp.try_sql($$insert into assignments (club_id, title) values ('22000000-0000-0000-0000-0000000000c1', 'ab')$$),
  pg_temp.try_sql(format('insert into assignments (club_id, title) values (%L, %L)', pg_temp.u('c1'), repeat('a', 141))),
  pg_temp.try_sql(format('insert into assignments (club_id, title, description) values (%L, %L, %L)', pg_temp.u('c1'), 'Garš apraksts', repeat('a', 4001))),
  pg_temp.try_sql($$insert into assignments (club_id, title, link_url) values ('22000000-0000-0000-0000-0000000000c1', 'Saite', 'http://example.com')$$),
  pg_temp.try_sql($$insert into assignments (club_id, title, link_url) values ('22000000-0000-0000-0000-0000000000c1', 'Saite', 'javascript:alert(1)')$$),
  pg_temp.try_sql($$insert into assignments (club_id, title, source, classroom_work_id, classroom_link) values ('22000000-0000-0000-0000-0000000000c1', 'Classroom', 'classroom', '1', 'https://evil.example/classroom.google.com/')$$),
  pg_temp.try_sql($$insert into assignments (club_id, title, source) values ('22000000-0000-0000-0000-0000000000c1', 'Classroom', 'classroom')$$),
  pg_temp.try_sql($$insert into assignments (club_id, title, source) values ('22000000-0000-0000-0000-0000000000c1', 'Avots', 'github')$$)]
  = array['23514','23514','23514','23514','23514','23514','23514','23514'] as checks_ok;
select pg_temp.try_sql(format('insert into assignments (club_id, title, description, link_url) values (%L, %L, %L, %L)',
         pg_temp.u('c1'), repeat('a', 140), repeat('b', 4000), 'https://example.com/uzd')) = 'ok' as limits_ok;
insert into assignments (club_id, title, source, classroom_work_id, classroom_link)
values (pg_temp.u('c1'), 'No Classroom', 'classroom', '777', 'https://classroom.google.com/c/1/a/777');
select pg_temp.try_msg($$insert into assignments (club_id, title, source, classroom_work_id) values ('22000000-0000-0000-0000-0000000000c1', 'Dublikāts', 'classroom', '777')$$)
       like '23505 %assignments_classroom_work_unique%' as work_id_unique_ok,
       pg_temp.try_sql($$insert into assignments (club_id, title, source, classroom_work_id) values ('22000000-0000-0000-0000-0000000000c3', 'Cita klase', 'classroom', '777')$$) = 'ok' as other_class_same_work_ok;
rollback;

\echo '152. v22 tikai skolotājs veido, labo un dzēš: skolēns 42501, svešais veido 42501 un labo P0001 (neatklāj), skolotājs var; dzēsts uzdevums mīksti'
begin;
select pg_temp.v22_fixture();
select pg_temp.try_msg($$select assignment_create('00000000-0000-0000-0000-0000000022b1', '22000000-0000-0000-0000-0000000000c1', 'Skolēna uzdevums', null, null, null, null)$$)
       = '42501 Uzdevumus var veidot tikai skolotājs.' as student_create_denied_ok,
       pg_temp.try_msg($$select assignment_create('00000000-0000-0000-0000-0000000022c1', '22000000-0000-0000-0000-0000000000c1', 'Svešs uzdevums', null, null, null, null)$$)
       = '42501 Uzdevumus var veidot tikai skolotājs.' as outsider_create_denied_ok,
       pg_temp.try_msg($$select assignment_create('00000000-0000-0000-0000-0000000022a1', '22000000-0000-0000-0000-0000000000c2', 'Grupā', null, null, null, null)$$)
       = '42501 Uzdevumus var veidot tikai skolotājs.' as group_admin_create_denied_ok;
select assignment_create(pg_temp.u('t'), pg_temp.u('c1'), 'Otrais uzdevums', 'Apraksts', now() + interval '1 day', 'https://example.com', null) is not null as teacher_create_ok,
       (select created_by from assignments where title = 'Otrais uzdevums') = pg_temp.u('t') as created_by_ok;
select pg_temp.try_msg($$select assignment_update('00000000-0000-0000-0000-0000000022b1', '22000000-0000-0000-0000-0000000000a1', 'Skolēns labo', null, null, null, null)$$)
       = '42501 Uzdevumus var labot tikai skolotājs.' as student_update_denied_ok,
       pg_temp.try_msg($$select assignment_update('00000000-0000-0000-0000-0000000022c1', '22000000-0000-0000-0000-0000000000a1', 'Svešais labo', null, null, null, null)$$)
       = 'P0001 Uzdevums nav atrasts.' as outsider_update_hidden_ok,
       pg_temp.try_msg($$select assignment_delete('00000000-0000-0000-0000-0000000022b1', '22000000-0000-0000-0000-0000000000a1')$$)
       = '42501 Uzdevumus var dzēst tikai skolotājs.' as student_delete_denied_ok;
select assignment_update(pg_temp.u('t'), pg_temp.u('a1'), 'Labots uzdevums', null, null, null, null);
select (select title from assignments where id = pg_temp.u('a1')) = 'Labots uzdevums'
   and (select due_at from assignments where id = pg_temp.u('a1')) is null as teacher_update_ok;
select assignment_delete(pg_temp.u('t'), pg_temp.u('a1'));
select (select deleted_at from assignments where id = pg_temp.u('a1')) is not null as soft_deleted_ok,
       pg_temp.try_msg($$select assignment_update('00000000-0000-0000-0000-0000000022a1', '22000000-0000-0000-0000-0000000000a1', 'Atkal', null, null, null, null)$$)
       = 'P0001 Uzdevums nav atrasts.' as deleted_not_editable_ok;
rollback;

\echo '153. v22 iesniegšana un vērtēšana: skolēns iesniedz, skolotājs un svešais nevar; vērtē tikai skolotājs; bez iesnieguma P0001; pēc vērtējuma nevar mainīt un atsaukt'
begin;
select pg_temp.v22_fixture();
select assignment_submit(pg_temp.u('s1'), pg_temp.u('a1'), 'Mans risinājums', 'https://github.com/s1/darbs', null) = 'submitted' as student_submit_ok,
       pg_temp.try_msg($$select assignment_submit('00000000-0000-0000-0000-0000000022a1', '22000000-0000-0000-0000-0000000000a1', 'x', null, null)$$)
       = '42501 Skolotājs darbu neiesniedz.' as teacher_submit_denied_ok,
       pg_temp.try_msg($$select assignment_submit('00000000-0000-0000-0000-0000000022c1', '22000000-0000-0000-0000-0000000000a1', 'x', null, null)$$)
       = 'P0001 Uzdevums nav atrasts.' as outsider_submit_hidden_ok,
       pg_temp.try_sql($$insert into assignment_submissions (assignment_id, user_id) values ('22000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000022a1')$$) = '42501' as teacher_direct_insert_denied_ok;
select assignment_submit(pg_temp.u('s1'), pg_temp.u('a1'), 'Labots risinājums', null, null) = 'submitted' as resubmit_status_ok;
select (select body from assignment_submissions where user_id = pg_temp.u('s1')) = 'Labots risinājums' as resubmit_ok,
       pg_temp.try_sql($$select assignment_submit('00000000-0000-0000-0000-0000000022b1', '22000000-0000-0000-0000-0000000000a1', null, 'ftp://x', null)$$) = '23514' as bad_link_ok;
select pg_temp.try_msg($$select assignment_grade('00000000-0000-0000-0000-0000000022b2', '22000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000022b1', '10', null)$$)
       = '42501 Vērtēt var tikai skolotājs.' as student_grade_denied_ok,
       pg_temp.try_msg($$select assignment_grade('00000000-0000-0000-0000-0000000022a1', '22000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000022b2', '10', null)$$)
       = 'P0001 Skolēns vēl nav iesniedzis.' as grade_missing_ok,
       pg_temp.try_msg($$select assignment_grade('00000000-0000-0000-0000-0000000022a1', '22000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000022b1', ' ', '')$$)
       = 'P0001 Ieraksti vērtējumu vai komentāru.' as grade_empty_ok,
       pg_temp.try_sql(format('select assignment_grade(%L, %L, %L, %L, null)', pg_temp.u('t'), pg_temp.u('a1'), pg_temp.u('s1'), repeat('9', 21))) = '23514' as grade_too_long_ok;
select assignment_grade(pg_temp.u('t'), pg_temp.u('a1'), pg_temp.u('s1'), '9', 'Labi, pievieno testus.');
select (select graded_by from assignment_submissions where user_id = pg_temp.u('s1')) = pg_temp.u('t') as graded_by_ok,
       pg_temp.try_msg($$select assignment_submit('00000000-0000-0000-0000-0000000022b1', '22000000-0000-0000-0000-0000000000a1', 'Vēlreiz', null, null)$$)
       = 'P0001 Darbs jau ir novērtēts.' as no_resubmit_after_grade_ok,
       pg_temp.try_msg($$select assignment_unsubmit('00000000-0000-0000-0000-0000000022b1', '22000000-0000-0000-0000-0000000000a1')$$)
       = 'P0001 Darbs jau ir novērtēts.' as no_unsubmit_after_grade_ok,
       pg_temp.try_msg($$update assignment_submissions set body = 'Slepeni labots' where user_id = '00000000-0000-0000-0000-0000000022b1'$$)
       = 'P0001 Darbs jau ir novērtēts.' as direct_edit_after_grade_ok,
       pg_temp.try_msg($$update assignment_submissions set graded_at = null where user_id = '00000000-0000-0000-0000-0000000022b1'$$)
       like '23514 %assignment_submissions_graded_check%' as grade_needs_graded_at_ok;
select assignment_delete(pg_temp.u('t'), pg_temp.u('a1'));
select pg_temp.try_msg($$select assignment_submit('00000000-0000-0000-0000-0000000022b2', '22000000-0000-0000-0000-0000000000a1', 'Par vēlu', null, null)$$)
       = 'P0001 Uzdevums nav atrasts.' as deleted_not_submittable_ok;
rollback;

\echo '154. v22 vaibo_assignment_status: graded, submitted, late, not_started (arī bez termiņa); atsaukts iesniegums atkal not_started'
begin;
select pg_temp.v22_fixture();
insert into assignments (id, club_id, title, due_at) values
  ('22000000-0000-0000-0000-0000000000a2', pg_temp.u('c1'), 'Nokavēts', now() - interval '1 hour'),
  ('22000000-0000-0000-0000-0000000000a3', pg_temp.u('c1'), 'Bez termiņa', null);
select assignment_submit(pg_temp.u('s1'), pg_temp.u('a1'), 'Darbs', null, null);
select assignment_submit(pg_temp.u('s2'), pg_temp.u('a1'), 'Darbs', null, null);
select assignment_grade(pg_temp.u('t'), pg_temp.u('a1'), pg_temp.u('s1'), '10', null);
select vaibo_assignment_status(pg_temp.u('a1'), pg_temp.u('s1')) = 'graded' as graded_ok,
       vaibo_assignment_status(pg_temp.u('a1'), pg_temp.u('s2')) = 'submitted' as submitted_ok,
       vaibo_assignment_status('22000000-0000-0000-0000-0000000000a2', pg_temp.u('s1')) = 'late' as late_ok,
       vaibo_assignment_status('22000000-0000-0000-0000-0000000000a3', pg_temp.u('s1')) = 'not_started' as no_due_not_started_ok;
select assignment_unsubmit(pg_temp.u('s2'), pg_temp.u('a1'));
select vaibo_assignment_status(pg_temp.u('a1'), pg_temp.u('s2')) = 'not_started' as unsubmit_not_started_ok,
       pg_temp.try_msg($$select assignment_unsubmit('00000000-0000-0000-0000-0000000022b2', '22000000-0000-0000-0000-0000000000a1')$$)
       = 'P0001 Darbs nav iesniegts.' as unsubmit_twice_ok;
rollback;

\echo '155. v22 iesniegšanas limits: 30 stundā der, 31. P0001; ieraksti vecāki par stundu neskaitās'
begin;
select pg_temp.v22_fixture();
insert into assignment_submit_log (user_id, created_at)
select pg_temp.u('s1'), now() - interval '2 hours' from generate_series(1, 50);
select count(*) filter (where r = 'ok') = 30 as thirty_ok
from (select pg_temp.try_sql(format('select assignment_submit(%L, %L, %L, null, null)', pg_temp.u('s1'), pg_temp.u('a1'), 'Mēģinājums ' || g)) as r
      from generate_series(1, 30) g) x;
select pg_temp.try_msg($$select assignment_submit('00000000-0000-0000-0000-0000000022b1', '22000000-0000-0000-0000-0000000000a1', 'Vēl', null, null)$$)
       = 'P0001 Pārāk daudz iesniegumu. Pamēģini pēc stundas.' as thirty_first_rejected_ok,
       (select count(*) from assignment_submit_log where user_id = pg_temp.u('s1')) = 30 as old_rows_pruned_ok,
       assignment_submit(pg_temp.u('s2'), pg_temp.u('a1'), 'Cits skolēns', null, null) = 'submitted' as other_user_ok;
rollback;

\echo '156. v22 atgādinājumi: 24 h un 2 h logi, skolotājs un iesniegušais netiek atgādināti, demo un izdzēsts izlaists, otrā palaišana 0, saite un virsraksts'
begin;
select pg_temp.v22_fixture();
insert into assignments (id, club_id, title, due_at, is_demo) values
  ('22000000-0000-0000-0000-0000000000d1', pg_temp.u('c1'), 'Rīt', now() + interval '20 hours', false),
  ('22000000-0000-0000-0000-0000000000d2', pg_temp.u('c1'), 'Drīz', now() + interval '1 hour', false),
  ('22000000-0000-0000-0000-0000000000d3', pg_temp.u('c1'), 'Pagājis', now() - interval '1 hour', false),
  ('22000000-0000-0000-0000-0000000000d4', pg_temp.u('c1'), 'Demo rīt', now() + interval '20 hours', true),
  ('22000000-0000-0000-0000-0000000000d5', pg_temp.u('c1'), 'Izdzēsts rīt', now() + interval '20 hours', false);
update assignments set deleted_at = now() where id = '22000000-0000-0000-0000-0000000000d5';
select assignment_submit(pg_temp.u('s1'), '22000000-0000-0000-0000-0000000000d1', 'Gatavs', null, null);
create temp table t156 as select vaibo_send_assignment_reminders() as n;
select (select n from t156) = 5 as first_run_five_ok,
       vaibo_send_assignment_reminders() = 0 as second_run_zero_ok,
       (select count(*) from notifications where assignment_id::text like '22000000-0000-0000-0000-0000000000d%') = 5 as five_rows_ok;
select (select array_agg(p.username || ':' || n.kind || ':' || a.title order by p.username, a.title, n.kind)
        from notifications n join profiles p on p.id = n.user_id join assignments a on a.id = n.assignment_id
        where a.club_id = pg_temp.u('c1'))
       = array['v22-skolens-1:assignment_due_24h:Drīz', 'v22-skolens-1:assignment_due_2h:Drīz',
               'v22-skolens-2:assignment_due_24h:Drīz', 'v22-skolens-2:assignment_due_2h:Drīz',
               'v22-skolens-2:assignment_due_24h:Rīt'] as who_and_what_ok,
       not exists (select 1 from notifications where user_id = pg_temp.u('t')) as teacher_not_reminded_ok,
       (select title from notifications where user_id = pg_temp.u('s2') and kind = 'assignment_due_24h'
          and assignment_id = '22000000-0000-0000-0000-0000000000d1') = 'Termiņš tuvāko 24 stundu laikā: Rīt' as title_24h_ok,
       (select title from notifications where user_id = pg_temp.u('s2') and kind = 'assignment_due_2h') = 'Termiņš tuvāko 2 stundu laikā: Drīz' as title_2h_ok,
       (select link from notifications where user_id = pg_temp.u('s2') and kind = 'assignment_due_2h')
       = '/g/v22-klase/uzdevumi?u=22000000-0000-0000-0000-0000000000d2' as link_ok;
select vaibo_send_assignment_reminders(now() + interval '19 hours') = 1 as later_2h_window_ok;
select exists (select 1 from notifications where user_id = pg_temp.u('s2') and kind = 'assignment_due_2h'
               and assignment_id = '22000000-0000-0000-0000-0000000000d1') as later_row_ok;
rollback;

\echo '157. v22 Classroom: divreiz importēts nedublējas un atjauno; skolotāja izdzēstais paliek izdzēsts; garums nogriezts; sveša saite null; last_synced_at; slikts ievads P0001'
begin;
select pg_temp.v22_fixture();
select vaibo_classroom_upsert(pg_temp.u('c1'), 'kurss1', jsonb_build_array(
  jsonb_build_object('work_id', '101', 'title', 'Pirmais Classroom', 'description', 'Apraksts', 'due_at', '2026-12-20T21:59:00Z',
                     'link', 'https://classroom.google.com/c/kurss1/a/101/details'),
  jsonb_build_object('work_id', '102', 'title', E'Otrais\nar rindu​', 'description', repeat('d', 5000), 'due_at', null,
                     'link', 'https://evil.example/phish'),
  jsonb_build_object('work_id', '103', 'title', repeat('t', 200)),
  jsonb_build_object('work_id', '104', 'title', 'X'))) = 4 as first_import_ok;
select (select count(*) from assignments where club_id = pg_temp.u('c1') and source = 'classroom') = 4 as four_rows_ok,
       (select title from assignments where classroom_work_id = '102') = 'Otrais ar rindu' as title_cleaned_ok,
       (select char_length(description) from assignments where classroom_work_id = '102') = 4000 as description_cut_ok,
       (select classroom_link from assignments where classroom_work_id = '102') is null as foreign_link_null_ok,
       (select char_length(title) from assignments where classroom_work_id = '103') = 140 as title_cut_ok,
       (select title from assignments where classroom_work_id = '104') = 'Classroom uzdevums X' as short_title_ok,
       (select due_at from assignments where classroom_work_id = '101') = '2026-12-20T21:59:00Z'::timestamptz as due_ok,
       (select last_synced_at is not null and course_id = 'kurss1' from classroom_links where club_id = pg_temp.u('c1')) as synced_ok;
select assignment_delete(pg_temp.u('t'), (select id from assignments where classroom_work_id = '101'));
select vaibo_classroom_upsert(pg_temp.u('c1'), 'kurss1', jsonb_build_array(
  jsonb_build_object('work_id', '101', 'title', 'Pirmais pārsaukts'),
  jsonb_build_object('work_id', '102', 'title', 'Vecais nosaukums'),
  jsonb_build_object('work_id', '102', 'title', 'Otrais pārsaukts'))) = 2 as second_import_ok;
select (select count(*) from assignments where club_id = pg_temp.u('c1') and source = 'classroom') = 4 as no_duplicates_ok,
       (select title from assignments where classroom_work_id = '101') = 'Pirmais pārsaukts' as title_updated_ok,
       (select deleted_at from assignments where classroom_work_id = '101') is not null as teacher_deletion_kept_ok,
       (select title from assignments where classroom_work_id = '102') = 'Otrais pārsaukts' as last_duplicate_wins_ok;
select pg_temp.try_msg($$select vaibo_classroom_upsert('22000000-0000-0000-0000-0000000000c2', 'kurss1', '[]')$$)
       = 'P0001 Classroom var piesaistīt tikai klases grupai' as group_rejected_ok,
       pg_temp.try_sql($$select vaibo_classroom_upsert('22000000-0000-0000-0000-0000000000c1', 'kurss1', '[{"work_id":"../x"}]')$$) = 'P0001' as bad_work_id_ok,
       pg_temp.try_sql($$select vaibo_classroom_upsert('22000000-0000-0000-0000-0000000000c1', 'kurss1', '{"work_id":"1"}')$$) = 'P0001' as not_array_ok;
rollback;

\echo '158. v22 paziņojumi: notifications_mark_read tikai savus (visus vai pēc ID); saite tikai relatīva; veids no saraksta'
begin;
select pg_temp.v22_fixture();
insert into notifications (user_id, kind, assignment_id, title, link) values
  (pg_temp.u('s1'), 'assignment_due_24h', pg_temp.u('a1'), 'A', '/g/v22-klase/uzdevumi'),
  (pg_temp.u('s1'), 'assignment_due_2h', pg_temp.u('a1'), 'B', '/g/v22-klase/uzdevumi'),
  (pg_temp.u('s2'), 'assignment_due_24h', pg_temp.u('a1'), 'C', '/g/v22-klase/uzdevumi');
select notifications_mark_read(pg_temp.u('s1'), array[(select id from notifications where user_id = pg_temp.u('s2'))]) = 0 as foreign_id_zero_ok,
       notifications_mark_read(pg_temp.u('s1'), array[(select id from notifications where title = 'A')]) = 1 as by_id_ok;
select notifications_mark_read(pg_temp.u('s1')) = 1 as rest_ok,
       (select read_at from notifications where user_id = pg_temp.u('s2')) is null as other_unread_ok;
select array[
  pg_temp.try_sql($$insert into notifications (user_id, kind, assignment_id, title, link) values ('00000000-0000-0000-0000-0000000022b2', 'assignment_due_2h', '22000000-0000-0000-0000-0000000000a1', 'x', '//evil.example')$$),
  pg_temp.try_sql($$insert into notifications (user_id, kind, assignment_id, title, link) values ('00000000-0000-0000-0000-0000000022b2', 'assignment_due_2h', '22000000-0000-0000-0000-0000000000a1', 'x', 'https://evil.example')$$),
  pg_temp.try_sql($$insert into notifications (user_id, kind, assignment_id, title, link) values ('00000000-0000-0000-0000-0000000022b2', 'assignment_due_2h', '22000000-0000-0000-0000-0000000000a1', 'x', '/\evil.example')$$),
  pg_temp.try_sql($$insert into notifications (user_id, kind, assignment_id, title, link) values ('00000000-0000-0000-0000-0000000022b2', 'nezinams', '22000000-0000-0000-0000-0000000000a1', 'x', '/g')$$),
  pg_temp.try_sql($$insert into notifications (user_id, kind, title, link) values ('00000000-0000-0000-0000-0000000022b2', 'assignment_due_2h', 'x', '/g')$$)]
  = array['23514','23514','23514','23514','23514'] as link_and_kind_checks_ok;
rollback;

\echo '159. v22 faili: uzdevuma failu redz klase, iesnieguma failu tikai iesniedzējs, skolotājs un globālais administrators; svešu failu pievienot nevar; Storage tīrīšana tos nedzēš'
begin;
select pg_temp.v22_fixture();
select pg_temp.v22_file('22000000-0000-0000-0000-0000000000f1', pg_temp.u('c1'), pg_temp.u('t'));
select pg_temp.v22_file('22000000-0000-0000-0000-0000000000f2', pg_temp.u('c1'), pg_temp.u('s1'));
select pg_temp.v22_file('22000000-0000-0000-0000-0000000000f3', pg_temp.u('c1'), pg_temp.u('s2'));
select pg_temp.v22_file('22000000-0000-0000-0000-0000000000f4', pg_temp.u('c3'), pg_temp.u('o'));
select pg_temp.v22_file('22000000-0000-0000-0000-0000000000f5', pg_temp.u('c1'), pg_temp.u('s1'));
update attachments set created_at = now() - interval '3 days' where id::text like '22000000-0000-0000-0000-0000000000f%';
select array[
  pg_temp.try_msg($$select assignment_create('00000000-0000-0000-0000-0000000022a1', '22000000-0000-0000-0000-0000000000c1', 'Ar skolēna failu', null, null, null, '22000000-0000-0000-0000-0000000000f2')$$),
  pg_temp.try_msg($$select assignment_create('00000000-0000-0000-0000-0000000022a1', '22000000-0000-0000-0000-0000000000c1', 'Ar citas klases failu', null, null, null, '22000000-0000-0000-0000-0000000000f4')$$),
  pg_temp.try_msg($$select assignment_submit('00000000-0000-0000-0000-0000000022b1', '22000000-0000-0000-0000-0000000000a1', null, null, '22000000-0000-0000-0000-0000000000f3')$$)]
  = array['P0001 Šo failu šeit pievienot nevar', 'P0001 Šo failu šeit pievienot nevar', 'P0001 Šo failu šeit pievienot nevar'] as foreign_files_rejected_ok;
select assignment_update(pg_temp.u('t'), pg_temp.u('a1'), 'Ar failu', null, null, null, '22000000-0000-0000-0000-0000000000f1');
select assignment_submit(pg_temp.u('s1'), pg_temp.u('a1'), null, null, '22000000-0000-0000-0000-0000000000f2') = 'submitted' as own_file_ok;
select pg_temp.try_msg($$insert into messages (channel_id, author_id, attachment_id) select id, '00000000-0000-0000-0000-0000000022b1', '22000000-0000-0000-0000-0000000000f2' from channels where club_id = '22000000-0000-0000-0000-0000000000c1' and kind = 'chat'$$)
       like '%jau pievienoji citur%' as reuse_in_message_rejected_ok;
select attachment_in_use('22000000-0000-0000-0000-0000000000f1') and attachment_in_use('22000000-0000-0000-0000-0000000000f2') as in_use_ok,
       (select array_agg(id order by id) from attachments_gc_candidates() where id::text like '22000000-0000-0000-0000-0000000000f%')
       = array['22000000-0000-0000-0000-0000000000f3', '22000000-0000-0000-0000-0000000000f4', '22000000-0000-0000-0000-0000000000f5']::uuid[] as gc_keeps_class_files_ok;
select attachment_visible('22000000-0000-0000-0000-0000000000f1', pg_temp.u('s2')) as classmate_sees_assignment_file_ok,
       not attachment_visible('22000000-0000-0000-0000-0000000000f1', pg_temp.u('o')) as outsider_no_assignment_file_ok,
       not attachment_visible('22000000-0000-0000-0000-0000000000f1', null) as anon_no_assignment_file_ok,
       attachment_visible('22000000-0000-0000-0000-0000000000f2', pg_temp.u('s1')) as uploader_sees_submission_ok,
       not attachment_visible('22000000-0000-0000-0000-0000000000f2', pg_temp.u('s2')) as classmate_no_submission_file_ok,
       attachment_visible('22000000-0000-0000-0000-0000000000f2', pg_temp.u('t')) as teacher_sees_submission_ok,
       attachment_visible('22000000-0000-0000-0000-0000000000f2', pg_temp.u('admin')) as global_admin_sees_submission_ok,
       not attachment_visible('22000000-0000-0000-0000-0000000000f2', pg_temp.u('o')) as outsider_no_submission_file_ok;
select assignment_delete(pg_temp.u('t'), pg_temp.u('a1'));
select not attachment_visible('22000000-0000-0000-0000-0000000000f1', pg_temp.u('s2')) as deleted_assignment_file_hidden_ok,
       attachment_visible('22000000-0000-0000-0000-0000000000f1', pg_temp.u('t')) as teacher_sees_deleted_file_ok;
rollback;

\echo '160. v22 Ziņot: klases biedrs var ziņot par uzdevumu, svešais un par izdzēstu P0001; administrators "Noņemt" mīksti dzēš uzdevumu'
begin;
select pg_temp.v22_fixture();
select pg_temp.try_sql($$insert into reports (reporter_id, target_type, target_id, reason) values ('00000000-0000-0000-0000-0000000022b1', 'assignment', '22000000-0000-0000-0000-0000000000a1', 'Uzdevumā ir aizskaroša saite')$$) = 'ok' as member_report_ok,
       pg_temp.try_msg($$insert into reports (reporter_id, target_type, target_id, reason) values ('00000000-0000-0000-0000-0000000022c1', 'assignment', '22000000-0000-0000-0000-0000000000a1', 'Svešs ziņojums')$$)
       = 'P0001 Uzdevums nav atrasts.' as outsider_report_hidden_ok,
       pg_temp.try_msg($$insert into reports (reporter_id, target_type, target_id, reason) values ('00000000-0000-0000-0000-0000000022b1', 'assignment', gen_random_uuid(), 'Neesošs uzdevums')$$)
       = 'P0001 Uzdevums nav atrasts.' as missing_report_ok,
       pg_temp.try_sql($$insert into reports (reporter_id, target_type, target_id, reason) values ('00000000-0000-0000-0000-0000000022b1', 'profile', '00000000-0000-0000-0000-0000000022c1', 'Profils joprojām der')$$) = 'ok' as other_types_unchanged_ok;
select (moderate_report((select id from reports where target_type = 'assignment'), pg_temp.u('admin'), 'remove')->>'target_removed')::boolean as removed_ok;
select (select deleted_at from assignments where id = pg_temp.u('a1')) is not null as assignment_soft_deleted_ok;
select pg_temp.try_msg($$insert into reports (reporter_id, target_type, target_id, reason) values ('00000000-0000-0000-0000-0000000022b2', 'assignment', '22000000-0000-0000-0000-0000000000a1', 'Jau izdzēsts')$$)
       = 'P0001 Uzdevums nav atrasts.' as deleted_report_hidden_ok;
rollback;

\echo '161. v22 delete_demo_data: dzēš demo klases uzdevumus un iesniegumus un atgriež skaitus; īstie paliek'
begin;
select pg_temp.v22_fixture();
insert into profiles (id, username, is_demo) values ('00000000-0000-0000-0000-0000000022d1', 'v22-demo-skolens', true);
insert into clubs (id, slug, name, kind, created_by, is_demo) values
  ('22000000-0000-0000-0000-0000000000e1', 'v22-demo-klase', 'Demo klase', 'class', pg_temp.u('t'), true);
insert into club_members (club_id, user_id) values ('22000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000022d1');
insert into assignments (id, club_id, title, is_demo) values
  ('22000000-0000-0000-0000-0000000000e2', '22000000-0000-0000-0000-0000000000e1', 'Demo uzdevums', true),
  ('22000000-0000-0000-0000-0000000000e3', '22000000-0000-0000-0000-0000000000e1', 'Demo uzdevums 2', true);
insert into assignment_submissions (assignment_id, user_id, body, grade, graded_at, is_demo) values
  ('22000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000022d1', 'Demo darbs', '8', now(), true);
select assignment_submit(pg_temp.u('s1'), pg_temp.u('a1'), 'Īsts darbs', null, null);
create temp table t161 as select delete_demo_data() as r;
select ((select r from t161)->>'assignments')::int = 2 and ((select r from t161)->>'assignment_submissions')::int = 1 as counts_ok,
       not exists (select 1 from assignments where is_demo) and not exists (select 1 from assignment_submissions where is_demo) as demo_gone_ok,
       exists (select 1 from assignments where id = pg_temp.u('a1'))
   and exists (select 1 from assignment_submissions where user_id = pg_temp.u('s1')) as real_rows_kept_ok;
rollback;

-- RLS testiem: Supabase maketi kā 119 un 140, plus Supabase noklusējuma tiesības jaunām tabulām un funkcijām,
-- lai pārbaude pierāda, ka v22 rls fails tās atņem.
create or replace function pg_temp.v22_supabase() returns void
language plpgsql as $$
begin
  create schema if not exists auth;
  create or replace function auth.uid() returns uuid language sql stable as $f$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
  $f$;
  grant usage on schema auth to anon, authenticated;
  create or replace function public.require_uid() returns uuid
  language plpgsql stable security definer set search_path = public as $f$
  begin
    if auth.uid() is null then
      raise exception 'Vispirms ienāc';
    end if;
    return auth.uid();
  end $f$;
  create or replace function public.is_global_admin() returns boolean
  language sql stable security definer set search_path = public as $f$
    select coalesce((select is_global_admin from profiles where id = auth.uid()), false)
  $f$;
  create or replace function public.is_member(p_club uuid) returns boolean
  language sql stable security definer set search_path = public as $f$
    select exists (select 1 from club_members where club_id = p_club and user_id = auth.uid())
  $f$;
  grant all on assignments, assignment_submissions, assignment_submit_log, notifications,
    classroom_tokens, classroom_links to anon, authenticated;
  grant execute on all functions in schema public to anon, authenticated;
  -- v9 kolonnu tiesības grupām.
  revoke insert, update on clubs from anon, authenticated;
  grant insert (slug, name, description, color, visibility, interests, created_by) on clubs to authenticated;
  grant update (name, description, color, visibility, interests) on clubs to authenticated;
  grant select on clubs to authenticated;
end $$;

create or replace function pg_temp.v22_as(p_user text) returns void
language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(pg_temp.u(p_user)::text, ''), true)
$$;

\echo '162. v22 rls lasīšana: skolēns redz savas klases neizdzēstos uzdevumus un tikai savu iesniegumu; skolotājs visus; svešā klase 0; paziņojumi tikai savi; classroom_links tikai skolotājs'
begin;
select pg_temp.v22_fixture();
select pg_temp.v22_supabase();
\ir migrations/20261208190100_v22_classes_rls.sql
insert into assignments (id, club_id, title, deleted_at) values
  ('22000000-0000-0000-0000-0000000000a4', pg_temp.u('c1'), 'Izdzēsts', now()),
  ('22000000-0000-0000-0000-0000000000a5', pg_temp.u('c3'), 'Citas klases', null);
select assignment_submit(pg_temp.u('s1'), pg_temp.u('a1'), 'Skolēna 1 darbs', null, null);
select assignment_submit(pg_temp.u('s2'), pg_temp.u('a1'), 'Skolēna 2 darbs', null, null);
insert into notifications (user_id, kind, assignment_id, title, link) values
  (pg_temp.u('s1'), 'assignment_due_24h', pg_temp.u('a1'), 'S1', '/g/v22-klase/uzdevumi'),
  (pg_temp.u('s2'), 'assignment_due_24h', pg_temp.u('a1'), 'S2', '/g/v22-klase/uzdevumi');
insert into classroom_links (club_id, course_id) values (pg_temp.u('c1'), 'kurss1');
insert into classroom_tokens (user_id, access_token, expires_at) values (pg_temp.u('t'), 'ya29.slepens', now() + interval '1 hour');
select pg_temp.v22_as('s1');
set local role authenticated;
select (select array_agg(title order by title) from assignments) = array['Pirmais uzdevums'] as student_sees_own_class_ok,
       (select array_agg(body) from assignment_submissions) = array['Skolēna 1 darbs'] as student_sees_only_own_submission_ok,
       (select array_agg(title) from notifications) = array['S1'] as own_notifications_ok,
       (select count(*) from classroom_links) = 0 as student_no_classroom_link_ok;
reset role;
select pg_temp.v22_as('t');
set local role authenticated;
select (select count(*) from assignments) = 2 as teacher_sees_deleted_ok,
       (select count(*) from assignment_submissions) = 2 as teacher_sees_all_submissions_ok,
       (select count(*) from classroom_links) = 1 as teacher_sees_link_ok,
       (select count(*) from notifications) = 0 as teacher_no_foreign_notifications_ok;
reset role;
select pg_temp.v22_as('o');
set local role authenticated;
select (select array_agg(title) from assignments) = array['Citas klases'] as outsider_only_own_class_ok,
       (select count(*) from assignment_submissions) = 0 as outsider_no_submissions_ok;
reset role;
select pg_temp.v22_as('admin');
set local role authenticated;
select (select count(*) from assignments where club_id = pg_temp.u('c1')) = 2
   and (select count(*) from assignment_submissions) = 2 as global_admin_sees_all_ok;
reset role;
rollback;

\echo '163. v22 rls rakstīšana un tiesības: tieši insert, update, delete 42501; classroom_tokens authenticated un anon 42501; anon visas tabulas 42501; iekšējās funkcijas 42501'
begin;
select pg_temp.v22_fixture();
select pg_temp.v22_supabase();
\ir migrations/20261208190100_v22_classes_rls.sql
select assignment_submit(pg_temp.u('s1'), pg_temp.u('a1'), 'Darbs', null, null);
insert into classroom_tokens (user_id, access_token, expires_at) values (pg_temp.u('t'), 'ya29.slepens', now() + interval '1 hour');
create temp table r163 (label text, state text);
grant insert, select on r163 to anon, authenticated;
select pg_temp.v22_as('t');
set local role authenticated;
insert into r163 values
  ('insert_assignment', pg_temp.try_sql($$insert into assignments (club_id, title) values ('22000000-0000-0000-0000-0000000000c1', 'Tiešs')$$)),
  ('update_assignment', pg_temp.try_sql($$update assignments set title = 'Tiešs' where id = '22000000-0000-0000-0000-0000000000a1'$$)),
  ('delete_assignment', pg_temp.try_sql($$delete from assignments where id = '22000000-0000-0000-0000-0000000000a1'$$)),
  ('grade_direct', pg_temp.try_sql($$update assignment_submissions set grade = '10', graded_at = now() where user_id = '00000000-0000-0000-0000-0000000022b1'$$)),
  ('tokens_teacher', pg_temp.try_sql($$select * from classroom_tokens$$)),
  ('tokens_insert', pg_temp.try_sql($$insert into classroom_tokens (user_id, access_token, expires_at) values ('00000000-0000-0000-0000-0000000022a1', 'x', now())$$)),
  ('links_insert', pg_temp.try_sql($$insert into classroom_links (club_id, course_id) values ('22000000-0000-0000-0000-0000000000c1', 'x')$$)),
  ('upsert', pg_temp.try_sql($$select vaibo_classroom_upsert('22000000-0000-0000-0000-0000000000c1', 'x', '[]')$$)),
  ('reminders', pg_temp.try_sql($$select vaibo_send_assignment_reminders()$$)),
  ('core_create', pg_temp.try_sql($$select assignment_create('00000000-0000-0000-0000-0000000022a1', '22000000-0000-0000-0000-0000000000c1', 'Kodols', null, null, null, null)$$)),
  ('core_status', pg_temp.try_sql($$select vaibo_assignment_status('22000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000022b1')$$)),
  ('core_teacher', pg_temp.try_sql($$select vaibo_is_teacher('22000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000022b1')$$)),
  ('core_visible', pg_temp.try_sql($$select attachment_visible(gen_random_uuid(), '00000000-0000-0000-0000-0000000022b1')$$)),
  ('submit_log', pg_temp.try_sql($$select * from assignment_submit_log$$));
reset role;
select pg_temp.v22_as('s1');
set local role authenticated;
insert into r163 values
  ('insert_submission_as_other', pg_temp.try_sql($$insert into assignment_submissions (assignment_id, user_id, body) values ('22000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000022b2', 'Viltots')$$)),
  ('update_own_submission', pg_temp.try_sql($$update assignment_submissions set body = 'Tiešs' where user_id = '00000000-0000-0000-0000-0000000022b1'$$)),
  ('insert_notification', pg_temp.try_sql($$insert into notifications (user_id, kind, assignment_id, title, link) values ('00000000-0000-0000-0000-0000000022b1', 'assignment_due_2h', '22000000-0000-0000-0000-0000000000a1', 'x', '/x')$$)),
  ('tokens_student', pg_temp.try_sql($$select * from classroom_tokens$$)),
  ('update_kind', pg_temp.try_sql($$update clubs set kind = 'group' where id = '22000000-0000-0000-0000-0000000000c1'$$));
reset role;
select pg_temp.v22_as('');
set local role anon;
insert into r163 values
  ('anon_assignments', pg_temp.try_sql($$select * from assignments$$)),
  ('anon_submissions', pg_temp.try_sql($$select * from assignment_submissions$$)),
  ('anon_notifications', pg_temp.try_sql($$select * from notifications$$)),
  ('anon_tokens', pg_temp.try_sql($$select * from classroom_tokens$$)),
  ('anon_links', pg_temp.try_sql($$select * from classroom_links$$)),
  ('anon_rpc_create', pg_temp.try_sql($$select rpc_create_assignment('22000000-0000-0000-0000-0000000000c1', 'Viesis')$$)),
  ('anon_rpc_submit', pg_temp.try_sql($$select rpc_submit_assignment('22000000-0000-0000-0000-0000000000a1')$$)),
  ('anon_reminders', pg_temp.try_sql($$select vaibo_send_assignment_reminders()$$));
reset role;
select string_agg(label || '=' || state, ', ' order by label) filter (where state <> '42501') as not_42501 from r163;
select bool_and(state = '42501') and count(*) = 27 as denied_42501_ok from r163;
select (select body from assignment_submissions where user_id = pg_temp.u('s1')) = 'Darbs'
   and not exists (select 1 from assignment_submissions where user_id = pg_temp.u('s2'))
   and (select title from assignments where id = pg_temp.u('a1')) = 'Pirmais uzdevums' as state_unchanged_ok;
select has_function_privilege('authenticated', 'rpc_create_assignment(uuid, text, text, timestamptz, text, uuid)', 'execute')
   and has_function_privilege('authenticated', 'rpc_update_assignment(uuid, text, text, timestamptz, text, uuid)', 'execute')
   and has_function_privilege('authenticated', 'rpc_delete_assignment(uuid)', 'execute')
   and has_function_privilege('authenticated', 'rpc_submit_assignment(uuid, text, text, uuid)', 'execute')
   and has_function_privilege('authenticated', 'rpc_unsubmit_assignment(uuid)', 'execute')
   and has_function_privilege('authenticated', 'rpc_grade_submission(uuid, uuid, text, text)', 'execute')
   and has_function_privilege('authenticated', 'rpc_mark_notifications_read(bigint[])', 'execute') as rpc_authenticated_ok,
       not has_function_privilege('anon', 'rpc_create_assignment(uuid, text, text, timestamptz, text, uuid)', 'execute')
   and not has_function_privilege('anon', 'rpc_grade_submission(uuid, uuid, text, text)', 'execute')
   and not has_function_privilege('anon', 'rpc_mark_notifications_read(bigint[])', 'execute')
   and not has_function_privilege('anon', 'is_teacher(uuid)', 'execute') as rpc_anon_denied_ok,
       has_function_privilege('service_role', 'vaibo_classroom_upsert(uuid, text, jsonb)', 'execute')
   and has_function_privilege('service_role', 'vaibo_send_assignment_reminders(timestamptz)', 'execute')
   and has_table_privilege('service_role', 'classroom_tokens', 'select') as service_role_ok,
       (select relrowsecurity from pg_class where oid = 'classroom_tokens'::regclass)
   and not exists (select 1 from pg_policies where tablename in ('classroom_tokens', 'assignment_submit_log'))
   and not exists (select 1 from pg_policies where tablename in ('assignments', 'assignment_submissions', 'notifications', 'classroom_links')
                   and cmd <> 'SELECT') as policies_select_only_ok;
rollback;

\echo '164. v22 rls rpc: skolēns veido 42501, skolotājs veido; skolēns iesniedz un vērtē 42501; skolotājs vērtē; atkārtota iesniegšana P0001; paziņojumi atzīmēti tikai savi; jauna klase caur kind kolonnu'
begin;
select pg_temp.v22_fixture();
select pg_temp.v22_supabase();
\ir migrations/20261208190100_v22_classes_rls.sql
insert into notifications (user_id, kind, assignment_id, title, link) values
  (pg_temp.u('s1'), 'assignment_due_24h', pg_temp.u('a1'), 'S1', '/g/v22-klase/uzdevumi'),
  (pg_temp.u('s2'), 'assignment_due_24h', pg_temp.u('a1'), 'S2', '/g/v22-klase/uzdevumi');
select pg_temp.v22_as('s1');
set local role authenticated;
select pg_temp.try_msg($$select rpc_create_assignment('22000000-0000-0000-0000-0000000000c1', 'Skolēna uzdevums')$$)
       = '42501 Uzdevumus var veidot tikai skolotājs.' as student_rpc_create_denied_ok,
       rpc_submit_assignment(pg_temp.u('a1'), 'Darbs caur rpc') = 'submitted' as student_rpc_submit_ok,
       pg_temp.try_msg($$select rpc_grade_submission('22000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000022b1', '10')$$)
       = '42501 Vērtēt var tikai skolotājs.' as student_rpc_grade_denied_ok,
       rpc_mark_notifications_read() = 1 as student_marks_own_ok;
reset role;
select pg_temp.v22_as('t');
set local role authenticated;
select rpc_create_assignment(pg_temp.u('c1'), 'Skolotāja uzdevums', null, now() + interval '1 day') is not null as teacher_rpc_create_ok;
select rpc_grade_submission(pg_temp.u('a1'), pg_temp.u('s1'), '9', 'Labi');
select (select count(*) from assignment_submissions where graded_at is not null) = 1 as teacher_rpc_grade_ok;
select pg_temp.try_sql($$insert into clubs (slug, name, kind, created_by) values ('v22-jauna-klase', 'Jauna klase', 'class', '00000000-0000-0000-0000-0000000022a1')$$) = 'ok' as kind_insert_grant_ok;
reset role;
select (select visibility from clubs where slug = 'v22-jauna-klase') = 'private'
   and vaibo_is_teacher((select id from clubs where slug = 'v22-jauna-klase'), pg_temp.u('t')) as new_class_teacher_ok,
       (select read_at from notifications where user_id = pg_temp.u('s2')) is null as other_notification_unread_ok;
select pg_temp.v22_as('s1');
set local role authenticated;
select pg_temp.try_msg($$select rpc_submit_assignment('22000000-0000-0000-0000-0000000000a1', 'Pēc vērtējuma')$$)
       = 'P0001 Darbs jau ir novērtēts.' as rpc_resubmit_after_grade_ok,
       pg_temp.try_msg($$select rpc_unsubmit_assignment('22000000-0000-0000-0000-0000000000a1')$$)
       = 'P0001 Darbs jau ir novērtēts.' as rpc_unsubmit_after_grade_ok;
reset role;
rollback;

-- ============================================================
-- v22b: klases pēc drošības audita.
-- ============================================================
\echo '165. v22b assignment_submissions.id: ir katrai rindai, unikāls, atkārtota iesniegšana to nemaina'
begin;
select pg_temp.v22_fixture();
select assignment_submit(pg_temp.u('s1'), pg_temp.u('a1'), 'Pirmais', null, null);
select assignment_submit(pg_temp.u('s2'), pg_temp.u('a1'), 'Otrais', null, null);
create temp table t165 as select id from assignment_submissions where user_id = pg_temp.u('s1');
select assignment_submit(pg_temp.u('s1'), pg_temp.u('a1'), 'Labots', null, null);
select (select id from assignment_submissions where user_id = pg_temp.u('s1')) = (select id from t165) as id_stable_ok,
       (select count(distinct id) from assignment_submissions where assignment_id = pg_temp.u('a1')) = 2 as ids_distinct_ok,
       pg_temp.try_msg(format('update assignment_submissions set id = %L where user_id = %L',
         (select id from t165), pg_temp.u('s2'))) like '23505 %assignment_submissions_id_key%' as id_unique_ok,
       (select attnotnull from pg_attribute where attrelid = 'assignment_submissions'::regclass and attname = 'id') as id_not_null_ok;
rollback;

\echo '166. v22b Ziņot par iesniegumu: iesniedzējs, skolotājs un globālais administrators var; klasesbiedrs, svešais un neesošs P0001; "Noņemt" P0001, "Noraidīt" der'
begin;
select pg_temp.v22_fixture();
select assignment_submit(pg_temp.u('s1'), pg_temp.u('a1'), 'Darbs', null, null);
create temp table t166 as select id from assignment_submissions where user_id = pg_temp.u('s1');
create or replace function pg_temp.v22b_report(p_reporter text) returns text
language sql as $$
  select pg_temp.try_msg(format(
    'insert into reports (reporter_id, target_type, target_id, reason) values (%L, %L, %L, %L)',
    pg_temp.u(p_reporter), 'submission', (select id from t166), 'Komentārā ir aizvainojums'))
$$;
select pg_temp.v22b_report('s1') = 'ok' as submitter_ok,
       pg_temp.v22b_report('t') = 'ok' as teacher_ok,
       pg_temp.v22b_report('admin') = 'ok' as global_admin_ok,
       pg_temp.v22b_report('s2') = 'P0001 Iesniegums nav atrasts.' as classmate_refused_ok,
       pg_temp.v22b_report('o') = 'P0001 Iesniegums nav atrasts.' as outsider_refused_ok,
       pg_temp.try_msg(format('insert into reports (reporter_id, target_type, target_id, reason) values (%L, %L, %L, %L)',
         pg_temp.u('s1'), 'submission', gen_random_uuid(), 'Neesošs')) = 'P0001 Iesniegums nav atrasts.' as missing_refused_ok;
select pg_temp.try_msg(format('select moderate_report(%L, %L, %L)',
         (select id from reports where target_type = 'submission' limit 1), pg_temp.u('admin'), 'remove'))
       = 'P0001 Iesniegumu šeit noņemt nevar. Noraidi ziņojumu vai aizliedz lietotājam ienākt.' as remove_refused_ok,
       (moderate_report((select id from reports where target_type = 'submission' limit 1), pg_temp.u('admin'), 'dismiss')->>'status') = 'dismissed' as dismiss_ok;
select exists (select 1 from assignment_submissions where id = (select id from t166)) as submission_kept_ok;
rollback;

\echo '167. v22b vērtēšana starp bloķētiem: skolēns bloķē skolotāju vai skolotājs skolēnu P0001; vērtējums netiek ierakstīts; citu skolēnu vērtē'
begin;
select pg_temp.v22_fixture();
select assignment_submit(pg_temp.u('s1'), pg_temp.u('a1'), 'Darbs', null, null);
select assignment_submit(pg_temp.u('s2'), pg_temp.u('a1'), 'Darbs', null, null);
select block_user(pg_temp.u('s1'), pg_temp.u('t'));
select pg_temp.try_msg(format('select assignment_grade(%L, %L, %L, %L, %L)', pg_temp.u('t'), pg_temp.u('a1'), pg_temp.u('s1'), '5', 'Komentārs'))
       = 'P0001 Šim skolēnam vērtējumu ierakstīt nevar.' as student_blocked_teacher_ok;
select unblock_user(pg_temp.u('s1'), pg_temp.u('t'));
select block_user(pg_temp.u('t'), pg_temp.u('s1'));
select pg_temp.try_msg(format('select assignment_grade(%L, %L, %L, %L, %L)', pg_temp.u('t'), pg_temp.u('a1'), pg_temp.u('s1'), '5', 'Komentārs'))
       = 'P0001 Šim skolēnam vērtējumu ierakstīt nevar.' as teacher_blocked_student_ok,
       (select graded_at from assignment_submissions where user_id = pg_temp.u('s1')) is null as not_graded_ok;
select pg_temp.try_sql(format('select assignment_grade(%L, %L, %L, %L, null)', pg_temp.u('t'), pg_temp.u('a1'), pg_temp.u('s2'), '9')) = 'ok' as other_student_graded_ok;
rollback;

\echo '168. v22b core bez rls faila: ar Supabase noklusējuma tiesībām authenticated un anon nevar izsaukt nevienu iekšējo funkciju; atkārtota palaišana droša'
begin;
grant execute on all functions in schema public to anon, authenticated;
\ir migrations/20261208191000_v22b_classes_hardening_core.sql
select count(*) = 0 as internal_revoked_ok,
       string_agg(p.oid::regprocedure::text, ', ') as still_executable
from pg_proc p
where p.pronamespace = 'public'::regnamespace
  and p.proname in ('vaibo_is_teacher', 'assignment_club_id', 'vaibo_check_class_attachment', 'vaibo_attachment_cleared',
                    'guard_club_kind', 'guard_channel_kind', 'guard_assignment', 'guard_assignment_submission',
                    'guard_report_target', 'vaibo_assignment_status', 'vaibo_assignment_for_teacher',
                    'assignment_create', 'assignment_update', 'assignment_delete', 'assignment_grade',
                    'assignment_submit', 'assignment_unsubmit', 'notifications_mark_read',
                    'vaibo_send_assignment_reminders', 'vaibo_classroom_upsert', 'moderate_report',
                    'attachment_in_use', 'attachment_visible')
  and (has_function_privilege('authenticated', p.oid, 'execute') or has_function_privilege('anon', p.oid, 'execute'));
rollback;

\echo '169. v22b uzdevumu limits: 30 stundā der, 31. P0001; Classroom imports un vecāki uzdevumi neskaitās; cits skolotājs var'
begin;
select pg_temp.v22_fixture();
insert into assignments (club_id, title, created_by, created_at)
select pg_temp.u('c1'), 'Vecs ' || g, pg_temp.u('t'), now() - interval '2 hours' from generate_series(1, 10) g;
select vaibo_classroom_upsert(pg_temp.u('c1'), 'kurss1',
  (select jsonb_agg(jsonb_build_object('work_id', 'w' || g, 'title', 'Classroom ' || g)) from generate_series(1, 40) g));
update classroom_links set linked_by = pg_temp.u('t') where club_id = pg_temp.u('c1');
update assignments set created_by = pg_temp.u('t') where source = 'classroom';
select count(*) filter (where r = 'ok') = 29 as twenty_nine_more_ok
from (select pg_temp.try_sql(format('select assignment_create(%L, %L, %L, null, null, null, null)',
        pg_temp.u('t'), pg_temp.u('c1'), 'Jauns ' || g)) as r from generate_series(1, 29) g) x;
select pg_temp.try_msg(format('select assignment_create(%L, %L, %L, null, null, null, null)', pg_temp.u('t'), pg_temp.u('c1'), 'Pārāk daudz'))
       = 'P0001 Pārāk daudz uzdevumu stundā. Pagaidi.' as thirty_first_refused_ok,
       (select count(*) from assignments where created_by = pg_temp.u('t') and source = 'vaibo' and created_at > now() - interval '1 hour') = 30 as thirty_recent_ok,
       pg_temp.try_sql(format('select assignment_create(%L, %L, %L, null, null, null, null)', pg_temp.u('o'), pg_temp.u('c3'), 'Cits skolotājs')) = 'ok' as other_teacher_ok;
rollback;

\echo '170. v22b rls: rpc_grade_submission bloķētam skolēnam P0001; skolēns caur PostgREST ziņo par klasesbiedra iesniegumu P0001, par savu der; iekšējās funkcijas 42501'
begin;
select pg_temp.v22_fixture();
select pg_temp.v22_supabase();
\ir migrations/20261208190100_v22_classes_rls.sql
\ir migrations/20261208191100_v22b_classes_hardening_rls.sql
select assignment_submit(pg_temp.u('s1'), pg_temp.u('a1'), 'Darbs', null, null);
select assignment_submit(pg_temp.u('s2'), pg_temp.u('a1'), 'Darbs', null, null);
select block_user(pg_temp.u('s1'), pg_temp.u('t'));
grant insert (reporter_id, target_type, target_id, reason) on reports to authenticated;
create temp table r170 (label text, state text);
grant insert, select on r170 to authenticated;
select pg_temp.v22_as('t');
set local role authenticated;
insert into r170 values
  ('grade_blocked', pg_temp.try_msg($$select rpc_grade_submission('22000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000022b1', '5')$$)),
  ('grade_other', pg_temp.try_msg($$select rpc_grade_submission('22000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000022b2', '9')$$)),
  ('core_grade', pg_temp.try_msg($$select assignment_grade('00000000-0000-0000-0000-0000000022a1', '22000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000022b1', '5', null)$$));
reset role;
-- Klasesbiedra iesnieguma ID skolēns caur RLS neredz. Uzbrucējs to var uzminēt vai noplūdināt, tāpēc ID dod pagaidu tabula.
create temp table t170 as select id from assignment_submissions where user_id = pg_temp.u('s1');
grant select on t170 to authenticated;
select pg_temp.v22_as('s2');
set local role authenticated;
insert into r170 values
  ('report_own', pg_temp.try_msg(format('insert into reports (reporter_id, target_type, target_id, reason) values (%L, %L, %L, %L)',
     pg_temp.u('s2'), 'submission', (select id from assignment_submissions where user_id = pg_temp.u('s2')), 'Komentārs mani aizskar'))),
  ('report_classmate', pg_temp.try_msg(format('insert into reports (reporter_id, target_type, target_id, reason) values (%L, %L, %L, %L)',
     pg_temp.u('s2'), 'submission', (select id from t170), 'Klasesbiedra darbs')));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r170;
select (select array_agg(state order by label) from r170)
       = array['42501 permission denied for function assignment_grade', 'P0001 Šim skolēnam vērtējumu ierakstīt nevar.', 'ok',
               'P0001 Iesniegums nav atrasts.', 'ok'] as states_ok;
rollback;

\echo '171. v23 rpc_xp_total: ienācis lietotājs redz cita nopelnīto XP summu (bez tēriņiem); viesis 42501; bez sesijas P0001; xp_total tieši 42501'
begin;
select pg_temp.v22_supabase();
\ir migrations/20261213010100_v23_xp_total_rpc_rls.sql
insert into profiles (id, username) values
  ('00000000-0000-0000-0000-0000000023a1', 'v23_lasa'),
  ('00000000-0000-0000-0000-0000000023b1', 'v23_kraj');
insert into xp_events (user_id, source, amount) values
  ('00000000-0000-0000-0000-0000000023b1', 'quest', 120),
  ('00000000-0000-0000-0000-0000000023b1', 'ship', 80),
  ('00000000-0000-0000-0000-0000000023b1', 'prize', -150);
create temp table r171 (label text, state text);
grant insert, select on r171 to anon, authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000023a1', true);
set local role authenticated;
insert into r171 values
  ('auth_total', (select rpc_xp_total('00000000-0000-0000-0000-0000000023b1')::text)),
  ('auth_direct', pg_temp.try_sql($$select xp_total('00000000-0000-0000-0000-0000000023b1')$$));
reset role;
select set_config('request.jwt.claim.sub', '', true);
set local role authenticated;
insert into r171 values ('no_session', pg_temp.try_sql($$select rpc_xp_total('00000000-0000-0000-0000-0000000023b1')$$));
reset role;
set local role anon;
insert into r171 values ('anon', pg_temp.try_sql($$select rpc_xp_total('00000000-0000-0000-0000-0000000023b1')$$));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r171;
select (select array_agg(state order by label) from r171) = array['42501', '42501', '200', 'P0001'] as states_ok;
rollback;

\echo '172. v24 un v24b profiles kolonnas: cits lietotājs nevar nolasīt discord_id, is_minor, last_quest_date, onboarded_at, theme, interests (42501); publiskās kolonnas un savs bio labojums strādā; rpc_me dod tikai savu rindu; viesim 42501'
begin;
select pg_temp.v22_supabase();
-- Kā Supabase pēc v13: savas rindas labojamās kolonnas.
grant update (username, theme, interests, cover_bg, bio) on profiles to authenticated;
\ir migrations/20261213020100_v24_profile_columns_rls.sql
\ir migrations/20261213020200_v24b_profile_interests_rls.sql
insert into profiles (id, username, discord_id, onboarded_at) values
  ('00000000-0000-0000-0000-0000000024a1', 'v24_lasa', 'd24a', now()),
  ('00000000-0000-0000-0000-0000000024b1', 'v24_cits', 'd24b', now());
create temp table r172 (label text, state text);
grant insert, select on r172 to anon, authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-0000000024a1', true);
set local role authenticated;
insert into r172 values
  ('a_public', pg_temp.try_sql($$select id, username, avatar_url, bio, cover_bg, xp, streak, plus_until, is_global_admin, created_at, is_demo from profiles where username = 'v24_cits'$$)),
  ('a_interests', pg_temp.try_sql($$select interests from profiles where username = 'v24_cits'$$)),
  ('b_discord', pg_temp.try_sql($$select discord_id from profiles where username = 'v24_cits'$$)),
  ('c_minor', pg_temp.try_sql($$select is_minor from profiles limit 1$$)),
  ('d_quest_date', pg_temp.try_sql($$select last_quest_date from profiles limit 1$$)),
  ('e_onboarded', pg_temp.try_sql($$select onboarded_at from profiles limit 1$$)),
  ('f_theme', pg_temp.try_sql($$select theme from profiles limit 1$$)),
  ('g_star', pg_temp.try_sql($$select * from profiles limit 1$$)),
  ('h_me_rows', (select count(*)::text from rpc_me())),
  ('i_me_discord', (select discord_id from rpc_me())),
  ('j_bio', pg_temp.try_sql($$update profiles set bio = 'Sveiki' where id = '00000000-0000-0000-0000-0000000024a1'$$)),
  ('k_insert', pg_temp.try_sql($$insert into profiles (id, username) values ('00000000-0000-0000-0000-0000000024c1', 'v24_jauns')$$)),
  ('l_delete', pg_temp.try_sql($$delete from profiles where id = '00000000-0000-0000-0000-0000000024b1'$$));
reset role;
set local role anon;
insert into r172 values ('m_anon_me', pg_temp.try_sql($$select * from rpc_me()$$));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r172;
select (select array_agg(state order by label) from r172)
       = array['42501', 'ok', '42501', '42501', '42501', '42501', '42501', '42501', '1', 'd24a', 'ok', '42501', '42501', '42501'] as states_ok,
       (select bio from profiles where id = '00000000-0000-0000-0000-0000000024a1') = 'Sveiki' as bio_saved_ok;
rollback;

-- ============================================================
-- v25 (punkts 26): ziņas izvēlne. Pārsūtīšana, "Saglabāt sev", piespraustās ziņas, foruma labošana.
-- ============================================================
create or replace function pg_temp.v25(p text) returns uuid
language sql immutable as $$
  select (case p
    when 'adm'  then '00000000-0000-0000-0000-0000000025a1'  -- privātās grupas P administrators
    when 'mem'  then '00000000-0000-0000-0000-0000000025b1'  -- P un Q biedrs
    when 'out'  then '00000000-0000-0000-0000-0000000025c1'  -- tikai Q biedrs
    when 'P'    then '25000000-0000-0000-0000-0000000000c1'
    when 'Q'    then '25000000-0000-0000-0000-0000000000c2'
    when 'p1'   then '25000000-0000-0000-0000-0000000000d1'  -- P čats
    when 'p2'   then '25000000-0000-0000-0000-0000000000d2'  -- P otrs čats
    when 'q1'   then '25000000-0000-0000-0000-0000000000e1'  -- Q čats
    when 'm1'   then '25000000-0000-0000-0000-0000000000f1'  -- mem ziņa P čatā
    when 'm2'   then '25000000-0000-0000-0000-0000000000f2'  -- adm ziņa P čatā
    when 'm3'   then '25000000-0000-0000-0000-0000000000f3'  -- out ziņa Q čatā
    when 'm4'   then '25000000-0000-0000-0000-0000000000f4'  -- mem ziņa P otrajā čatā
    when 'm6'   then '25000000-0000-0000-0000-0000000000f6'  -- izdzēsta mem ziņa P čatā
    when 'post' then '25000000-0000-0000-0000-0000000000a1'  -- mem tēma galvenajā forumā (v28)
    when 'cmt'  then '25000000-0000-0000-0000-0000000000a2'  -- adm atbilde mem tēmā
  end)::uuid
$$;

create or replace function pg_temp.v25_as(p text) returns void
language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(pg_temp.v25(p)::text, ''), true)
$$;

-- Supabase makets: v2 un v18 palīgfunkcijas, messages politikas un tiesības, noklusējuma grants jaunajām tabulām.
create or replace function pg_temp.v25_supabase() returns void
language plpgsql as $$
begin
  perform pg_temp.v22_supabase();
  create or replace function public.can_read_club(p_club uuid) returns boolean
  language sql stable security definer set search_path = public as $f$
    select exists (select 1 from clubs where id = p_club and visibility = 'public')
        or is_member(p_club)
        or is_global_admin()
  $f$;
  create or replace function public.channel_club_id(p_channel uuid) returns uuid
  language sql stable security definer set search_path = public as $f$
    select club_id from channels where id = p_channel
  $f$;
  create or replace function public.is_club_admin(p_club uuid) returns boolean
  language sql stable security definer set search_path = public as $f$
    select is_global_admin() or exists (
      select 1 from club_members where club_id = p_club and user_id = auth.uid() and role = 'admin')
  $f$;
  create or replace function public.can_read_post(p_post uuid) returns boolean
  language sql stable security definer set search_path = public, pg_temp as $f$
    select exists (select 1 from posts p
                   where p.id = p_post and can_read_club(p.club_id)
                     and (p.deleted_at is null or is_global_admin()))
  $f$;
  alter table messages enable row level security;
  create policy read_messages on messages for select to authenticated
    using (can_read_club(channel_club_id(channel_id)));
  create policy write_message on messages for insert to authenticated
    with check (author_id = auth.uid() and not is_demo and is_member(channel_club_id(channel_id)));
  create policy edit_message on messages for update to authenticated
    using (author_id = auth.uid() or is_club_admin(channel_club_id(channel_id)))
    with check (author_id = auth.uid() or is_club_admin(channel_club_id(channel_id)));
  grant select, insert on messages to authenticated;
  grant update (body, deleted_at) on messages to authenticated;
  grant all on channel_pins, saved_items to anon, authenticated;
end $$;

create or replace function pg_temp.v25_fixture() returns void
language plpgsql as $$
begin
  insert into profiles (id, username) values
    (pg_temp.v25('adm'), 'v25_admins'), (pg_temp.v25('mem'), 'v25_biedrs'), (pg_temp.v25('out'), 'v25_svesais');
  insert into clubs (id, slug, name, visibility) values
    (pg_temp.v25('P'), 'v25-priv', 'V25 privātā', 'private'),
    (pg_temp.v25('Q'), 'v25-publ', 'V25 publiskā', 'public');
  update channels set id = pg_temp.v25('p1') where club_id = pg_temp.v25('P') and slug = 'cats';
  update channels set id = pg_temp.v25('q1') where club_id = pg_temp.v25('Q') and slug = 'cats';
  insert into channels (id, club_id, kind, slug, name, position) values
    (pg_temp.v25('p2'), pg_temp.v25('P'), 'chat', 'otrs', 'otrs', 2);
  insert into club_members (club_id, user_id, role) values
    (pg_temp.v25('P'), pg_temp.v25('adm'), 'admin'),
    (pg_temp.v25('P'), pg_temp.v25('mem'), 'member'),
    (pg_temp.v25('Q'), pg_temp.v25('mem'), 'member'),
    (pg_temp.v25('Q'), pg_temp.v25('out'), 'member');
  insert into messages (id, channel_id, author_id, body) values
    (pg_temp.v25('m1'), pg_temp.v25('p1'), pg_temp.v25('mem'), 'Privāta ziņa'),
    (pg_temp.v25('m2'), pg_temp.v25('p1'), pg_temp.v25('adm'), 'Administratora ziņa'),
    (pg_temp.v25('m3'), pg_temp.v25('q1'), pg_temp.v25('out'), 'Publiska ziņa'),
    (pg_temp.v25('m4'), pg_temp.v25('p2'), pg_temp.v25('mem'), 'Cita kanāla ziņa'),
    (pg_temp.v25('m6'), pg_temp.v25('p1'), pg_temp.v25('mem'), 'Drīz izdzēsta');
  update messages set deleted_at = now() where id = pg_temp.v25('m6');
  insert into posts (id, club_id, author_id, title, body, tags) values
    (pg_temp.v25('post'), (select id from clubs where is_main), pg_temp.v25('mem'), 'Biedra tēma', 'Tēmas sākotnējais teksts', array['jautājums']);
  insert into comments (id, post_id, author_id, body) values
    (pg_temp.v25('cmt'), pg_temp.v25('post'), pg_temp.v25('adm'), 'Administratora atbilde');
end $$;

\echo '173. v25 saved_items: savs saraksts redzams tikai sev; citam user_id 42501; svešas privātas grupas ziņu saglabāt 42501; izdzēstu ziņu 42501; svešu ierakstu dzēst nevar; viesis 42501'
-- v28: privātu tēmu vairs nav. Gadījums "svešas privātas grupas tēma" izņemts, privātas grupas saturu pārbauda d_foreign_private_msg.
begin;
select pg_temp.v25_fixture();
select pg_temp.v25_supabase();
\ir migrations/20261213030100_v25_message_menu_rls.sql
create temp table r173 (label text, state text);
grant insert, select on r173 to anon, authenticated;
select pg_temp.v25_as('mem');
set local role authenticated;
insert into r173 values
  ('a_own_private', pg_temp.try_msg(format('insert into saved_items (user_id, message_id) values (%L, %L)', pg_temp.v25('mem'), pg_temp.v25('m1')))),
  ('b_own_post', pg_temp.try_msg(format('insert into saved_items (user_id, post_id) values (%L, %L)', pg_temp.v25('mem'), pg_temp.v25('post')))),
  ('c_deleted', pg_temp.try_msg(format('insert into saved_items (user_id, message_id) values (%L, %L)', pg_temp.v25('mem'), pg_temp.v25('m6'))));
reset role;
select pg_temp.v25_as('out');
set local role authenticated;
insert into r173 values
  ('d_foreign_private_msg', pg_temp.try_msg(format('insert into saved_items (user_id, message_id) values (%L, %L)', pg_temp.v25('out'), pg_temp.v25('m1')))),
  ('f_other_user_id', pg_temp.try_msg(format('insert into saved_items (user_id, message_id) values (%L, %L)', pg_temp.v25('mem'), pg_temp.v25('m3')))),
  ('g_own_public', pg_temp.try_msg(format('insert into saved_items (user_id, message_id) values (%L, %L)', pg_temp.v25('out'), pg_temp.v25('m3'))));
insert into r173 values ('h_out_sees', (select count(*)::text from saved_items));
with d as (delete from saved_items where user_id = '00000000-0000-0000-0000-0000000025b1' returning 1)
insert into r173 select 'i_out_delete_foreign', count(*)::text from d;
reset role;
set local role anon;
insert into r173 values ('j_anon', pg_temp.try_sql('select * from saved_items'));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r173;
select (select array_agg(state order by label) from r173)
       = array['ok', 'ok', '42501 new row violates row-level security policy for table "saved_items"',
               '42501 new row violates row-level security policy for table "saved_items"',
               '42501 new row violates row-level security policy for table "saved_items"',
               'ok', '1', '0', '42501'] as states_ok,
       (select count(*) from saved_items where user_id = pg_temp.v25('mem')) = 2 as member_rows_kept_ok;
rollback;

\echo '174. v25 channel_pins: biedrs piesprauž 42501 un atsprauž 0 rindu; administrators piesprauž un atsprauž; citas kanāla ziņa P0001; 51. piespraudums P0001; pinned_by nosaka serveris; izdzēsta ziņa pazūd no piespraustajām; viesis 42501'
begin;
select pg_temp.v25_fixture();
select pg_temp.v25_supabase();
\ir migrations/20261213030100_v25_message_menu_rls.sql
insert into messages (channel_id, author_id, body, is_demo)
select pg_temp.v25('p1'), pg_temp.v25('adm'), 'Pildviela ' || g, true from generate_series(1, 49) g;
create temp table r174 (label text, state text);
grant insert, select on r174 to anon, authenticated;
select pg_temp.v25_as('mem');
set local role authenticated;
insert into r174 values
  ('a_member_pin', pg_temp.try_msg(format('insert into channel_pins (message_id, channel_id) values (%L, %L)', pg_temp.v25('m1'), pg_temp.v25('p1'))));
reset role;
select pg_temp.v25_as('adm');
set local role authenticated;
insert into r174 values
  ('b_admin_pin', pg_temp.try_msg(format('insert into channel_pins (message_id, channel_id) values (%L, %L)', pg_temp.v25('m1'), pg_temp.v25('p1')))),
  ('c_other_channel', pg_temp.try_msg(format('insert into channel_pins (message_id, channel_id) values (%L, %L)', pg_temp.v25('m4'), pg_temp.v25('p1')))),
  ('d_fill_49', pg_temp.try_msg(format('insert into channel_pins (message_id, channel_id) select id, channel_id from messages where channel_id = %L and is_demo', pg_temp.v25('p1')))),
  ('e_pin_51', pg_temp.try_msg(format('insert into channel_pins (message_id, channel_id) values (%L, %L)', pg_temp.v25('m2'), pg_temp.v25('p1'))));
reset role;
select pg_temp.v25_as('mem');
set local role authenticated;
with d as (delete from channel_pins where message_id = '25000000-0000-0000-0000-0000000000f1' returning 1)
insert into r174 select 'f_member_unpin', count(*)::text from d;
reset role;
select pg_temp.v25_as('adm');
set local role authenticated;
with d as (delete from channel_pins where message_id = '25000000-0000-0000-0000-0000000000f1' returning 1)
insert into r174 select 'g_admin_unpin', count(*)::text from d;
insert into r174 values
  ('h_pin_after_unpin', pg_temp.try_msg(format('insert into channel_pins (message_id, channel_id) values (%L, %L)', pg_temp.v25('m2'), pg_temp.v25('p1'))));
insert into r174 values
  ('i_delete_pinned', pg_temp.try_msg(format('update messages set deleted_at = now() where id = %L', pg_temp.v25('m2'))));
reset role;
set local role anon;
insert into r174 values ('j_anon', pg_temp.try_sql('select * from channel_pins'));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r174;
select (select array_agg(state order by label) from r174)
       = array['42501 new row violates row-level security policy for table "channel_pins"', 'ok',
               'P0001 Piespraust var tikai šī kanāla ziņu', 'ok',
               'P0001 Kanālā jau ir 50 piespraustas ziņas. Vispirms atsprauž kādu.',
               '0', '1', 'ok', 'ok', '42501'] as states_ok,
       (select count(*) from channel_pins where channel_id = pg_temp.v25('p1')) = 49 as deleted_unpinned_ok,
       not exists (select 1 from channel_pins where message_id = pg_temp.v25('m2')) as deleted_message_gone_ok,
       (select bool_and(pinned_by = pg_temp.v25('adm')) from channel_pins) as pinned_by_server_ok;
rollback;

\echo '175. v25 pārsūtīšana: privātas grupas ziņa uz citu kanālu tajā pašā grupā der, uz citu grupu P0001; sveša privāta P0001; ar tekstu P0001; izdzēsta P0001; pārsūtītu labot P0001; ķēde norāda uz oriģinālu; svešs autors 42501'
begin;
select pg_temp.v25_fixture();
select pg_temp.v25_supabase();
\ir migrations/20261213030100_v25_message_menu_rls.sql
create temp table r175 (label text, state text);
grant insert, select on r175 to authenticated;
select pg_temp.v25_as('mem');
set local role authenticated;
insert into r175 values
  ('a_same_club', pg_temp.try_msg(format('insert into messages (id, channel_id, author_id, forwarded_from) values (%L, %L, %L, %L)',
     '25000000-0000-0000-0000-0000000000f7', pg_temp.v25('p2'), pg_temp.v25('mem'), pg_temp.v25('m1')))),
  ('b_other_club', pg_temp.try_msg(format('insert into messages (channel_id, author_id, forwarded_from) values (%L, %L, %L)',
     pg_temp.v25('q1'), pg_temp.v25('mem'), pg_temp.v25('m1')))),
  ('c_with_body', pg_temp.try_msg(format('insert into messages (channel_id, author_id, forwarded_from, body) values (%L, %L, %L, %L)',
     pg_temp.v25('p2'), pg_temp.v25('mem'), pg_temp.v25('m1'), 'Mans komentārs'))),
  ('d_deleted', pg_temp.try_msg(format('insert into messages (channel_id, author_id, forwarded_from) values (%L, %L, %L)',
     pg_temp.v25('p2'), pg_temp.v25('mem'), pg_temp.v25('m6'))));
insert into r175 values
  ('e_edit_forwarded', pg_temp.try_msg(format('update messages set body = %L where id = %L', 'Pielikts teksts', '25000000-0000-0000-0000-0000000000f7'))),
  ('f_spoof_author', pg_temp.try_msg(format('insert into messages (channel_id, author_id, forwarded_from) values (%L, %L, %L)',
     pg_temp.v25('q1'), pg_temp.v25('out'), pg_temp.v25('m3'))));
reset role;
select pg_temp.v25_as('out');
set local role authenticated;
insert into r175 values
  ('g_foreign_private', pg_temp.try_msg(format('insert into messages (channel_id, author_id, forwarded_from) values (%L, %L, %L)',
     pg_temp.v25('q1'), pg_temp.v25('out'), pg_temp.v25('m1')))),
  ('h_public', pg_temp.try_msg(format('insert into messages (id, channel_id, author_id, forwarded_from) values (%L, %L, %L, %L)',
     '25000000-0000-0000-0000-0000000000f8', pg_temp.v25('q1'), pg_temp.v25('out'), pg_temp.v25('m3'))));
reset role;
select pg_temp.v25_as('mem');
set local role authenticated;
insert into r175 values
  ('i_chain', pg_temp.try_msg(format('insert into messages (id, channel_id, author_id, forwarded_from) values (%L, %L, %L, %L)',
     '25000000-0000-0000-0000-0000000000f9', pg_temp.v25('p1'), pg_temp.v25('mem'), '25000000-0000-0000-0000-0000000000f8')));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r175;
select (select array_agg(state order by label) from r175)
       = array['ok', 'P0001 Privātas grupas ziņu var pārsūtīt tikai tajā pašā grupā',
               'P0001 Pārsūtītai ziņai nav sava satura', 'P0001 Šo ziņu pārsūtīt nevar',
               'P0001 Pārsūtītu ziņu labot nevar',
               '42501 new row violates row-level security policy for table "messages"',
               'P0001 Šo ziņu pārsūtīt nevar', 'ok', 'ok'] as states_ok,
       (select forwarded_from from messages where id = '25000000-0000-0000-0000-0000000000f9') = pg_temp.v25('m3') as chain_points_to_original_ok,
       (select body from messages where id = '25000000-0000-0000-0000-0000000000f7') is null as forward_has_no_body_ok;
rollback;

\echo '176. v25 ziņas labošana: grupas administrators svešu tekstu pārrakstīt P0001, dzēst var; autors labo; svešais 0 rindu'
begin;
select pg_temp.v25_fixture();
select pg_temp.v25_supabase();
\ir migrations/20261213030100_v25_message_menu_rls.sql
create temp table r176 (label text, state text);
grant insert, select on r176 to authenticated;
select pg_temp.v25_as('adm');
set local role authenticated;
insert into r176 values
  ('a_admin_rewrite', pg_temp.try_msg(format('update messages set body = %L where id = %L', 'Pārrakstīts', pg_temp.v25('m1'))));
reset role;
select pg_temp.v25_as('mem');
set local role authenticated;
insert into r176 values
  ('b_author_edit', pg_temp.try_msg(format('update messages set body = %L where id = %L', 'Labots teksts', pg_temp.v25('m1'))));
reset role;
select pg_temp.v25_as('out');
set local role authenticated;
with u as (update messages set body = 'Svešs' where id = '25000000-0000-0000-0000-0000000000f1' returning 1)
insert into r176 select 'c_outsider_edit', count(*)::text from u;
reset role;
select pg_temp.v25_as('adm');
set local role authenticated;
insert into r176 values
  ('d_admin_delete', pg_temp.try_msg(format('update messages set deleted_at = now() where id = %L', pg_temp.v25('m1'))));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r176;
select (select array_agg(state order by label) from r176)
       = array['P0001 Labot var tikai savu ziņu', 'ok', '0', 'ok'] as states_ok,
       (select deleted_at is not null and body is null and edited_at is not null from messages where id = pg_temp.v25('m1')) as deleted_by_admin_ok,
       exists (select 1 from moderation_archive where target_id = pg_temp.v25('m1') and body = 'Labots teksts') as author_edit_archived_ok;
rollback;

\echo '177. v25 rpc_edit_forum_item: autors labo savu tēmu un atbildi (edited_at); svešu tēmu un atbildi P0001, arī grupas administrators; tukšs teksts un nepareizs veids P0001; viesis 42501'
begin;
select pg_temp.v25_fixture();
select pg_temp.v25_supabase();
\ir migrations/20261213030100_v25_message_menu_rls.sql
create temp table r177 (label text, state text);
grant insert, select on r177 to anon, authenticated;
select pg_temp.v25_as('mem');
set local role authenticated;
insert into r177 values
  ('a_own_post', pg_temp.try_msg(format('select rpc_edit_forum_item(%L, %L, %L)', 'post', pg_temp.v25('post'), 'Biedra labotais tēmas teksts'))),
  ('b_foreign_comment', pg_temp.try_msg(format('select rpc_edit_forum_item(%L, %L, %L)', 'comment', pg_temp.v25('cmt'), 'Pārrakstīta atbilde'))),
  ('c_blank', pg_temp.try_msg(format('select rpc_edit_forum_item(%L, %L, %L)', 'post', pg_temp.v25('post'), '   '))),
  ('d_bad_kind', pg_temp.try_msg(format('select rpc_edit_forum_item(%L, %L, %L)', 'message', pg_temp.v25('m1'), 'Teksts')));
reset role;
select pg_temp.v25_as('adm');
set local role authenticated;
insert into r177 values
  ('e_admin_foreign_post', pg_temp.try_msg(format('select rpc_edit_forum_item(%L, %L, %L)', 'post', pg_temp.v25('post'), 'Administrators pārraksta'))),
  ('f_own_comment', pg_temp.try_msg(format('select rpc_edit_forum_item(%L, %L, %L)', 'comment', pg_temp.v25('cmt'), 'Administratora labotā atbilde')));
reset role;
set local role anon;
insert into r177 values
  ('g_anon', pg_temp.try_sql(format('select rpc_edit_forum_item(%L, %L, %L)', 'post', pg_temp.v25('post'), 'Viesis pārraksta')));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r177;
select (select array_agg(state order by label) from r177)
       = array['ok', 'P0001 Labot var tikai savu ierakstu', 'P0001 Tukšu tekstu saglabāt nevar',
               'P0001 Nepareizs ieraksta veids', 'P0001 Labot var tikai savu ierakstu', 'ok', '42501'] as states_ok,
       (select body = 'Biedra labotais tēmas teksts' and edited_at is not null from posts where id = pg_temp.v25('post')) as post_edited_ok,
       (select body = 'Administratora labotā atbilde' and edited_at is not null from comments where id = pg_temp.v25('cmt')) as comment_edited_ok;
rollback;

\echo '178. v26 video un audio: mp4, webm, mp3, ogg, wav pieņemti; text/html un image/svg+xml 23514'
begin;
create temp table v26 as select
  (select id from clubs where slug = 'vtdt-web') as club,
  '00000000-0000-0000-0000-000000000002'::uuid as anna;
create temp table r178 (mime text, state text);
insert into r178
select m, pg_temp.try_sql(format($$insert into attachments (uploader_id, club_id, path, file_name, mime_type, size_bytes)
         values (%L, %L, %L, %L, %L, 10)$$, anna, club, club || '/' || anna || '/' || gen_random_uuid() || '.' || e, 'f.' || e, m))
from v26, (values ('video/mp4', 'mp4'), ('video/webm', 'webm'), ('audio/mpeg', 'mp3'), ('audio/ogg', 'ogg'),
                  ('audio/wav', 'wav'), ('text/html', 'html'), ('image/svg+xml', 'svg')) as t(m, e);
select string_agg(mime || '=' || state, ' | ' order by mime) as states from r178;
select (select array_agg(state order by mime) from r178)
       = array['ok', 'ok', 'ok', '23514', '23514', 'ok', 'ok'] as states_ok;
rollback;

-- v27: saglabāšanas un piespraušanas minūtes limits. Cikls ievieto un dzēš, žurnāls skaita arī izdzēstās.
-- Palīgs: n reizes ievieto un uzreiz izdzēš, atgriež pirmo kļūdu kā 'k: kods teksts' vai 'ok'.
create or replace function pg_temp.v27_loop(p_n integer, p_insert text, p_delete text) returns text
language plpgsql as $$
declare
  v_state text;
begin
  for k in 1..p_n loop
    v_state := pg_temp.try_msg(p_insert);
    if v_state <> 'ok' then
      return k || ': ' || v_state;
    end if;
    execute p_delete;
  end loop;
  return 'ok';
end $$;

\echo '179. v27 saved_items minūtes limits: 30 saglabāšanas ar dzēšanu pēc kārtas der, 31. P0001; cits lietotājs saglabā; žurnāls pārlūkam 42501'
begin;
select pg_temp.v25_fixture();
select pg_temp.v25_supabase();
\ir migrations/20261213030100_v25_message_menu_rls.sql
\ir migrations/20261213050100_v27_menu_rate_limit_rls.sql
create temp table r179 (label text, state text);
grant insert, select on r179 to anon, authenticated;
select pg_temp.v25_as('mem');
set local role authenticated;
insert into r179 values
  ('a_30_saves', pg_temp.v27_loop(30,
     format('insert into saved_items (user_id, message_id) values (%L, %L)', pg_temp.v25('mem'), pg_temp.v25('m3')),
     format('delete from saved_items where user_id = %L', pg_temp.v25('mem')))),
  ('b_save_31', pg_temp.try_msg(format('insert into saved_items (user_id, message_id) values (%L, %L)', pg_temp.v25('mem'), pg_temp.v25('m3')))),
  ('c_log_read', pg_temp.try_sql('select * from menu_action_log'));
reset role;
select pg_temp.v25_as('out');
set local role authenticated;
insert into r179 values
  ('d_other_user', pg_temp.try_msg(format('insert into saved_items (user_id, message_id) values (%L, %L)', pg_temp.v25('out'), pg_temp.v25('m3'))));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r179;
select (select array_agg(state order by label) from r179)
       = array['ok', 'P0001 Pārāk ātri. Pagaidi minūti.', '42501', 'ok'] as states_ok,
       not exists (select 1 from saved_items where user_id = pg_temp.v25('mem')) as limited_row_absent_ok,
       (select count(*) from menu_action_log where user_id = pg_temp.v25('mem') and kind = 'save') = 30 as log_counts_deleted_ok;
rollback;

\echo '180. v27 channel_pins minūtes limits: 60 piespraušanas ar atspraušanu pēc kārtas der, 61. P0001; serviss bez JWT piesprauž; žurnāls pārlūkam 42501'
begin;
select pg_temp.v25_fixture();
select pg_temp.v25_supabase();
\ir migrations/20261213030100_v25_message_menu_rls.sql
\ir migrations/20261213050100_v27_menu_rate_limit_rls.sql
create temp table r180 (label text, state text);
grant insert, select on r180 to anon, authenticated;
select pg_temp.v25_as('adm');
set local role authenticated;
insert into r180 values
  ('a_60_pins', pg_temp.v27_loop(60,
     format('insert into channel_pins (message_id, channel_id) values (%L, %L)', pg_temp.v25('m2'), pg_temp.v25('p1')),
     format('delete from channel_pins where message_id = %L', pg_temp.v25('m2')))),
  ('b_pin_61', pg_temp.try_msg(format('insert into channel_pins (message_id, channel_id) values (%L, %L)', pg_temp.v25('m2'), pg_temp.v25('p1')))),
  ('c_log_read', pg_temp.try_sql('select * from menu_action_log'));
reset role;
select pg_temp.v25_as('nobody');
insert into r180 values
  ('d_service_pin', pg_temp.try_msg(format('insert into channel_pins (message_id, channel_id) values (%L, %L)', pg_temp.v25('m2'), pg_temp.v25('p1'))));
select string_agg(label || '=' || state, ' | ' order by label) as states from r180;
select (select array_agg(state order by label) from r180)
       = array['ok', 'P0001 Pārāk ātri. Pagaidi minūti.', '42501', 'ok'] as states_ok,
       (select pinned_by is null from channel_pins where message_id = pg_temp.v25('m2')) as service_pin_no_owner_ok,
       (select count(*) from menu_action_log where user_id = pg_temp.v25('adm') and kind = 'pin') = 60 as log_counts_unpinned_ok;
rollback;

-- ============================================================
-- v28 (punkts 29): viens galvenais forums, grupu birkas (supabase/migrations/20261213060000_v28_main_forum_core.sql un _rls.sql)
-- ============================================================
-- Lietotāji: au (P biedrs, tēmas autors), ad (P administrators), out (Q administrators, nav P biedrs), ga (adrians, globālais).
-- P privātā grupa v28-priv, Q publiskā grupa v28-publ. post: au tēma galvenajā forumā, post2: out tēma galvenajā forumā.
create or replace function pg_temp.v28(p text) returns uuid
language sql immutable as $$
  select (case p
    when 'au'    then '00000000-0000-0000-0000-0000000028a1'
    when 'ad'    then '00000000-0000-0000-0000-0000000028b1'
    when 'out'   then '00000000-0000-0000-0000-0000000028c1'
    when 'ga'    then '00000000-0000-0000-0000-000000000001'
    when 'P'     then '28000000-0000-0000-0000-0000000000c1'
    when 'Q'     then '28000000-0000-0000-0000-0000000000c2'
    when 'post'  then '28000000-0000-0000-0000-0000000000a1'
    when 'post2' then '28000000-0000-0000-0000-0000000000a2'
  end)::uuid
$$;

create or replace function pg_temp.v28_tag(p_slug text) returns uuid
language sql stable as $$
  select id from club_tags where slug = p_slug
$$;

create or replace function pg_temp.v28_main() returns uuid
language sql stable as $$
  select id from clubs where is_main
$$;

create or replace function pg_temp.v28_as(p text) returns void
language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(pg_temp.v28(p)::text, ''), true)
$$;

create or replace function pg_temp.v28_post_tags(p_post uuid) returns text[]
language sql stable as $$
  select coalesce(array_agg(t.slug order by t.slug), '{}') from post_club_tags pt join club_tags t on t.id = pt.tag_id
  where pt.post_id = p_post
$$;

create or replace function pg_temp.v28_fixture() returns void
language plpgsql as $$
begin
  insert into profiles (id, username) values
    (pg_temp.v28('au'), 'v28_autors'), (pg_temp.v28('ad'), 'v28_admins'), (pg_temp.v28('out'), 'v28_svesais');
  insert into clubs (id, slug, name, visibility, color, created_by) values
    (pg_temp.v28('P'), 'v28-priv', 'V28 privātā', 'private', 'kirsis', pg_temp.v28('ad')),
    (pg_temp.v28('Q'), 'v28-publ', 'V28 publiskā', 'public', 'zale', pg_temp.v28('out'));
  insert into club_members (club_id, user_id, role) values (pg_temp.v28('P'), pg_temp.v28('au'), 'member');
  insert into posts (id, club_id, author_id, title, body, tags) values
    (pg_temp.v28('post'), pg_temp.v28_main(), pg_temp.v28('au'), 'Autora tēma', 'Tēmas teksts galvenajā forumā', array['jautājums']),
    (pg_temp.v28('post2'), pg_temp.v28_main(), pg_temp.v28('out'), 'Svešā tēma', 'Svešā tēma galvenajā forumā', array['projekts']);
end $$;

\echo '181. v28 club_tags: grupai automātiski 1 birka, vēl 2 der, 4. P0001; galvenajai grupai P0001; slikta adrese, dublikāts, garš nosaukums P0001'
begin;
select pg_temp.v28_fixture();
create temp table r181 (label text, state text);
insert into r181 values
  ('a_second', pg_temp.try_msg(format('select vaibo_create_club_tag(%L, %L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), 'v28-otra', 'Otrā'))),
  ('b_third', pg_temp.try_msg(format('select vaibo_create_club_tag(%L, %L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), 'v28-tresa', 'Trešā'))),
  ('c_fourth', pg_temp.try_msg(format('select vaibo_create_club_tag(%L, %L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), 'v28-ceturta', 'Ceturtā'))),
  ('d_main_insert', pg_temp.try_msg(format('insert into club_tags (club_id, slug, name) values (%L, %L, %L)', pg_temp.v28_main(), 'v28-galvena', 'Galvenā'))),
  ('e_main_fn', pg_temp.try_msg(format('select vaibo_create_club_tag(%L, %L, %L, %L)', pg_temp.v28('ga'), pg_temp.v28_main(), 'v28-galv', 'Galvenā'))),
  ('f_bad_slug', pg_temp.try_msg(format('select vaibo_create_club_tag(%L, %L, %L, %L)', pg_temp.v28('out'), pg_temp.v28('Q'), 'Slikta adrese', 'Slikta'))),
  ('g_duplicate', pg_temp.try_msg(format('select vaibo_create_club_tag(%L, %L, %L, %L)', pg_temp.v28('out'), pg_temp.v28('Q'), 'v28-priv', 'Dublikāts'))),
  ('h_long_name', pg_temp.try_msg(format('select vaibo_create_club_tag(%L, %L, %L, %L)', pg_temp.v28('out'), pg_temp.v28('Q'), 'v28-gars', repeat('a', 31))));
select string_agg(label || '=' || state, ' | ' order by label) as states from r181;
select (select array_agg(state order by label) from r181)
       = array['ok', 'ok', 'P0001 Grupai var būt ne vairāk kā 3 birkas',
               'P0001 Galvenajai grupai grupu birku nav', 'P0001 Galvenajai grupai grupu birku nav',
               'P0001 Birkas adresē var būt 2 līdz 30 mazie latīņu burti, cipari vai defises.',
               'P0001 Tāda birka jau ir.', 'P0001 Birkas nosaukumā var būt 1 līdz 30 zīmes.'] as states_ok,
       (select count(*) from club_tags where club_id = pg_temp.v28('P')) = 3 as three_tags_ok,
       not exists (select 1 from club_tags where club_id = pg_temp.v28_main()) as main_has_no_tags_ok;
rollback;

\echo '182. v28 rpc_create_club_tag: biedrs un ne-biedrs P0001; grupas administrators un globālais der; tiešs insert, update, delete 42501; viesis 42501'
begin;
select pg_temp.v28_fixture();
select pg_temp.v25_supabase();
\ir migrations/20261213060100_v28_main_forum_rls.sql
create temp table r182 (label text, state text);
grant insert, select on r182 to anon, authenticated;
select pg_temp.v28_as('au');
set local role authenticated;
insert into r182 values
  ('a_member', pg_temp.try_msg(format('select rpc_create_club_tag(%L, %L, %L)', pg_temp.v28('P'), 'v28-biedra', 'Biedra'))),
  ('b_direct_insert', pg_temp.try_sql(format('insert into club_tags (club_id, slug, name) values (%L, %L, %L)', pg_temp.v28('P'), 'v28-tiesi', 'Tieši'))),
  ('c_direct_update', pg_temp.try_sql(format('update club_tags set name = %L where club_id = %L', 'Pārdēvēta', pg_temp.v28('P')))),
  ('d_direct_delete', pg_temp.try_sql(format('delete from club_tags where club_id = %L', pg_temp.v28('P'))));
reset role;
select pg_temp.v28_as('out');
set local role authenticated;
insert into r182 values
  ('e_outsider', pg_temp.try_msg(format('select rpc_create_club_tag(%L, %L, %L)', pg_temp.v28('P'), 'v28-svesa', 'Svešā')));
reset role;
select pg_temp.v28_as('ad');
set local role authenticated;
insert into r182 values
  ('f_club_admin', pg_temp.try_msg(format('select rpc_create_club_tag(%L, %L, %L)', pg_temp.v28('P'), 'v28-admina', 'Administratora')));
reset role;
select pg_temp.v28_as('ga');
set local role authenticated;
insert into r182 values
  ('g_global_admin', pg_temp.try_msg(format('select rpc_create_club_tag(%L, %L, %L)', pg_temp.v28('Q'), 'v28-globala', 'Globālā')));
reset role;
set local role anon;
insert into r182 values
  ('h_anon', pg_temp.try_sql(format('select rpc_create_club_tag(%L, %L, %L)', pg_temp.v28('Q'), 'v28-viesa', 'Viesa')));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r182;
select (select array_agg(state order by label) from r182)
       = array['P0001 Birku var izveidot tikai grupas administrators.', '42501', '42501', '42501',
               'P0001 Birku var izveidot tikai grupas administrators.', 'ok', 'ok', '42501'] as states_ok,
       (select array_agg(slug order by slug) from club_tags where club_id in (pg_temp.v28('P'), pg_temp.v28('Q')))
         = array['v28-admina', 'v28-globala', 'v28-priv', 'v28-publ'] as tags_ok,
       (select created_by from club_tags where slug = 'v28-admina') = pg_temp.v28('ad') as created_by_ok;
rollback;

\echo '183. v28 rpc_set_post_club_tags: autors liek 2 birkas, 4 P0001; svešu tēmu P0001; ne-biedrs P0001; tiešs insert un delete 42501; citas grupas birka paliek; globālais der; izdzēsta tēma P0001; viesis 42501'
begin;
select pg_temp.v28_fixture();
select vaibo_create_club_tag(pg_temp.v28('ad'), pg_temp.v28('P'), 'v28-pa', 'Pa');
select vaibo_create_club_tag(pg_temp.v28('ad'), pg_temp.v28('P'), 'v28-pb', 'Pb');
insert into club_members (club_id, user_id, role) values (pg_temp.v28('Q'), pg_temp.v28('au'), 'member');
select pg_temp.v25_supabase();
\ir migrations/20261213060100_v28_main_forum_rls.sql
create temp table r183 (label text, state text);
grant insert, select on r183 to anon, authenticated;
select pg_temp.v28_as('au');
set local role authenticated;
insert into r183 values
  ('a_two', pg_temp.try_msg(format('select rpc_set_post_club_tags(%L, %L::uuid[])', pg_temp.v28('post'),
     array[pg_temp.v28_tag('v28-priv'), pg_temp.v28_tag('v28-publ')]))),
  ('b_four', pg_temp.try_msg(format('select rpc_set_post_club_tags(%L, %L::uuid[])', pg_temp.v28('post'),
     array[pg_temp.v28_tag('v28-priv'), pg_temp.v28_tag('v28-pa'), pg_temp.v28_tag('v28-pb'), pg_temp.v28_tag('v28-publ')]))),
  ('c_duplicates', pg_temp.try_msg(format('select rpc_set_post_club_tags(%L, %L::uuid[])', pg_temp.v28('post'),
     array[pg_temp.v28_tag('v28-priv'), pg_temp.v28_tag('v28-priv'), pg_temp.v28_tag('v28-publ')]))),
  ('d_foreign_post', pg_temp.try_msg(format('select rpc_set_post_club_tags(%L, %L::uuid[])', pg_temp.v28('post2'),
     array[pg_temp.v28_tag('v28-publ')]))),
  ('e_unknown_tag', pg_temp.try_msg(format('select rpc_set_post_club_tags(%L, %L::uuid[])', pg_temp.v28('post'),
     array[gen_random_uuid()]))),
  ('f_direct_insert', pg_temp.try_sql(format('insert into post_club_tags (post_id, tag_id) values (%L, %L)', pg_temp.v28('post'), pg_temp.v28_tag('v28-pa')))),
  ('g_direct_delete', pg_temp.try_sql(format('delete from post_club_tags where post_id = %L', pg_temp.v28('post'))));
reset role;
select pg_temp.v28_as('out');
set local role authenticated;
insert into r183 values
  ('h_non_member', pg_temp.try_msg(format('select rpc_set_post_club_tags(%L, %L::uuid[])', pg_temp.v28('post2'),
     array[pg_temp.v28_tag('v28-priv')]))),
  ('i_own_club', pg_temp.try_msg(format('select rpc_set_post_club_tags(%L, %L::uuid[])', pg_temp.v28('post2'),
     array[pg_temp.v28_tag('v28-publ')])));
reset role;
delete from club_members where club_id = pg_temp.v28('Q') and user_id = pg_temp.v28('au');
select pg_temp.v28_as('au');
set local role authenticated;
insert into r183 values
  ('j_left_club_stays', pg_temp.try_msg(format('select rpc_set_post_club_tags(%L, %L::uuid[])', pg_temp.v28('post'), '{}')));
reset role;
select pg_temp.v28_as('ga');
set local role authenticated;
insert into r183 values
  ('k_global_admin', pg_temp.try_msg(format('select rpc_set_post_club_tags(%L, %L::uuid[])', pg_temp.v28('post2'),
     array[pg_temp.v28_tag('v28-priv'), pg_temp.v28_tag('v28-publ')])));
reset role;
update posts set deleted_at = now() where id = pg_temp.v28('post2');
select pg_temp.v28_as('ga');
set local role authenticated;
insert into r183 values
  ('l_deleted_post', pg_temp.try_msg(format('select rpc_set_post_club_tags(%L, %L::uuid[])', pg_temp.v28('post2'), '{}')));
reset role;
set local role anon;
insert into r183 values
  ('m_anon', pg_temp.try_sql(format('select rpc_set_post_club_tags(%L, %L::uuid[])', pg_temp.v28('post'), '{}')));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r183;
select (select array_agg(state order by label) from r183)
       = array['ok', 'P0001 Tēmai var būt ne vairāk kā 3 grupu birkas', 'ok',
               'P0001 Birkas var mainīt tikai tēmas autors', 'P0001 Birka nav atrasta', '42501', '42501',
               'P0001 Grupas birku var pielikt tikai grupas biedrs', 'ok', 'ok', 'ok',
               'P0001 Izdzēstai tēmai birkas mainīt nevar', '42501'] as states_ok,
       pg_temp.v28_post_tags(pg_temp.v28('post')) = array['v28-publ'] as foreign_club_tag_stays_ok,
       pg_temp.v28_post_tags(pg_temp.v28('post2')) = array['v28-priv', 'v28-publ'] as admin_tags_ok,
       (select created_by from post_club_tags where post_id = pg_temp.v28('post2') and tag_id = pg_temp.v28_tag('v28-priv'))
         = pg_temp.v28('ga') as created_by_ok;
rollback;

\echo '184. v28 tēma tikai galvenās grupas forumā: publiska un privāta grupa, čata kanāls, pārvietošana, foruma kanāls grupā P0001; galvenajā forumā tēma un atbilde der'
begin;
select pg_temp.v28_fixture();
create temp table r184 (label text, state text);
insert into r184 values
  ('a_public_club', pg_temp.try_msg(format('insert into posts (club_id, author_id, title, body, tags) values (%L, %L, %L, %L, %L)',
     pg_temp.v28('Q'), pg_temp.v28('out'), 'Grupas tēma', 'Tēma grupas forumā', '{jautājums}'))),
  ('b_private_club', pg_temp.try_msg(format('insert into posts (club_id, author_id, title, body, tags) values (%L, %L, %L, %L, %L)',
     pg_temp.v28('P'), pg_temp.v28('au'), 'Privāta tēma', 'Tēma privātas grupas forumā', '{jautājums}'))),
  ('c_chat_channel', pg_temp.try_msg(format('insert into posts (club_id, channel_id, author_id, title, body, tags) values (%L, %L, %L, %L, %L, %L)',
     pg_temp.v28_main(), (select id from channels where club_id = pg_temp.v28_main() and kind = 'chat' limit 1),
     pg_temp.v28('au'), 'Čata tēma', 'Tēma galvenās grupas čatā', '{jautājums}'))),
  ('d_move_to_club', pg_temp.try_msg(format('update posts set club_id = %L where id = %L', pg_temp.v28('Q'), pg_temp.v28('post')))),
  ('e_club_forum_channel', pg_temp.try_msg(format('insert into channels (club_id, kind, slug, name) values (%L, %L, %L, %L)',
     pg_temp.v28('Q'), 'forum', 'forums', 'forums'))),
  ('f_main_post', pg_temp.try_msg(format('insert into posts (club_id, author_id, title, body, tags) values (%L, %L, %L, %L, %L)',
     pg_temp.v28_main(), pg_temp.v28('out'), 'Galvenā tēma', 'Tēma galvenajā forumā', '{jautājums}'))),
  ('g_comment', pg_temp.try_msg(format('insert into comments (post_id, author_id, body) values (%L, %L, %L)',
     pg_temp.v28('post'), pg_temp.v28('out'), 'Atbilde tēmai')));
select string_agg(label || '=' || state, ' | ' order by label) as states from r184;
select (select array_agg(state order by label) from r184)
       = array['P0001 Forums ir tikai galvenajā grupā', 'P0001 Forums ir tikai galvenajā grupā',
               'P0001 Forums ir tikai galvenajā grupā', 'P0001 Forums ir tikai galvenajā grupā',
               'P0001 Forums ir tikai galvenajā grupā', 'ok', 'ok'] as states_ok,
       (select ch.kind = 'forum' and ch.club_id = pg_temp.v28_main() from posts p join channels ch on ch.id = p.channel_id
        where p.title = 'Galvenā tēma') as main_forum_ok;
rollback;

\echo '185. v28 jauna grupa: tikai #čats (klasei arī uzdevumi), birka ar grupas adresi un nosaukumu līdz 30 zīmēm, aizņemta adrese ar piedēkli, demo birka is_demo; galvenajai grupai forums un 0 birku'
begin;
insert into clubs (slug, name) values
  ('v28-jauna', 'Jaunā grupa'),
  ('v28-' || repeat('a', 36), repeat('Ļ', 35)),
  ('v28-' || repeat('a', 26) || 'bbbbbbbbbb', 'Otra gara');
insert into clubs (slug, name, is_demo) values ('v28-demo', 'Demo grupa', true);
insert into clubs (slug, name, kind) values ('v28-klase', 'Klase', 'class');
select (select array_agg(slug order by slug) from channels where club_id = (select id from clubs where slug = 'v28-jauna'))
         = array['cats'] as only_chat_ok,
       (select array_agg(slug order by slug) from channels where club_id = (select id from clubs where slug = 'v28-klase'))
         = array['cats', 'uzdevumi'] as class_channels_ok,
       (select slug = 'v28-jauna' and name = 'Jaunā grupa' and not is_demo from club_tags
        where club_id = (select id from clubs where slug = 'v28-jauna')) as tag_ok,
       (select slug = 'v28-' || repeat('a', 26) and name = repeat('Ļ', 30) from club_tags
        where club_id = (select id from clubs where slug = 'v28-' || repeat('a', 36))) as long_tag_ok,
       (select slug ~ ('^v28-' || repeat('a', 21) || '-[0-9a-f]{4}$') from club_tags
        where club_id = (select id from clubs where slug = 'v28-' || repeat('a', 26) || 'bbbbbbbbbb')) as taken_slug_suffix_ok,
       (select is_demo from club_tags where club_id = (select id from clubs where slug = 'v28-demo')) as demo_tag_ok,
       exists (select 1 from club_tags where club_id = (select id from clubs where slug = 'v28-klase')) as class_tag_ok,
       (select count(*) from channels where club_id = pg_temp.v28_main() and kind = 'forum') = 1 as main_forum_ok,
       not exists (select 1 from club_tags where club_id = pg_temp.v28_main()) as main_no_tag_ok,
       not exists (select 1 from channels ch join clubs c on c.id = ch.club_id where ch.kind = 'forum' and not c.is_main)
         as no_club_forums_ok;
rollback;

-- Vecais stāvoklis pirms v28: tēmas grupu foruma kanālos. Trigeri uz brīdi izslēgti, lai to var izveidot.
create or replace function pg_temp.v28_legacy(p_slug text, p_visibility text, p_demo boolean) returns uuid
language plpgsql as $$
declare
  v_club uuid;
begin
  insert into clubs (slug, name, visibility, is_demo) values (p_slug, 'Vecā ' || p_slug, p_visibility, p_demo)
  returning id into v_club;
  alter table channels disable trigger channels_kind_guard;
  insert into channels (club_id, kind, slug, name, position) values (v_club, 'forum', 'forums', 'forums', 1);
  alter table channels enable trigger channels_kind_guard;
  return v_club;
end $$;

create or replace function pg_temp.v28_legacy_post(p_id uuid, p_club uuid, p_demo boolean, p_attachment uuid) returns void
language plpgsql as $$
begin
  alter table posts disable trigger posts_channel;
  insert into posts (id, club_id, channel_id, author_id, title, body, tags, is_demo, attachment_id)
  values (p_id, p_club, (select id from channels where club_id = p_club and kind = 'forum'), pg_temp.v28('au'),
          'Vecā tēma', 'Tēma vecajā grupas forumā', '{jautājums}', p_demo, p_attachment);
  alter table posts enable trigger posts_channel;
end $$;

\echo '186. v28 pārcelšana: tēmas uz galveno forumu ar savas grupas birku, grupai bez birkas tā tiek izveidota; privātas ne-demo tēma izdzēsta un pielikums neaiztikts; demo un publiska redzama; grupu foruma kanāli izdzēsti; otrreiz 0'
begin;
select pg_temp.v28_fixture();
create temp table v28src (post uuid, club uuid, att uuid);
insert into v28src values
  ('28000000-0000-0000-0000-0000000000e1', pg_temp.v28_legacy('v28-vecais', 'public', false), null),
  ('28000000-0000-0000-0000-0000000000e2', pg_temp.v28_legacy('v28-vecais-priv', 'private', false), null),
  ('28000000-0000-0000-0000-0000000000e3', pg_temp.v28_legacy('v28-vecais-demo', 'private', true), null);
insert into v28src values ('28000000-0000-0000-0000-0000000000e4', (select id from clubs where slug = 'v28-vecais-priv'), null);
delete from club_tags where club_id = (select club from v28src where post = '28000000-0000-0000-0000-0000000000e1');
update v28src set att = '28000000-0000-0000-0000-0000000000f2' where post = '28000000-0000-0000-0000-0000000000e2';
insert into attachments (id, uploader_id, club_id, path, file_name, mime_type, size_bytes)
select att, pg_temp.v28('au'), club, club || '/' || pg_temp.v28('au') || '/' || gen_random_uuid() || '.png', 'a.png', 'image/png', 10
from v28src where att is not null;
select pg_temp.v28_legacy_post(post, club, club = (select id from clubs where slug = 'v28-vecais-demo'), att) from v28src;
update posts set deleted_at = '2026-12-01 10:00+02' where id = '28000000-0000-0000-0000-0000000000e4';
create temp table r186 as select vaibo_move_forum_to_main() as result;
create temp table r186b as select vaibo_move_forum_to_main() as result;
select result from r186;
select (select bool_and(p.club_id = pg_temp.v28_main()
                        and p.channel_id = (select id from channels where club_id = pg_temp.v28_main() and kind = 'forum'))
        from posts p join v28src s on s.post = p.id) as moved_to_main_forum_ok,
       (select bool_and(exists (select 1 from post_club_tags pt join club_tags t on t.id = pt.tag_id
                                where pt.post_id = s.post and t.club_id = s.club))
        from v28src s) as own_club_tag_ok,
       (select count(*) from club_tags where club_id = (select club from v28src where post = '28000000-0000-0000-0000-0000000000e1')) = 1
         as missing_tag_created_ok,
       (select deleted_at is not null and deleted_by is null from posts where id = '28000000-0000-0000-0000-0000000000e2')
         as private_hidden_ok,
       (select deleted_at = '2026-12-01 10:00+02' from posts where id = '28000000-0000-0000-0000-0000000000e4') as old_deleted_kept_ok,
       (select club_id = (select club from v28src where post = '28000000-0000-0000-0000-0000000000e2')
        from attachments where id = '28000000-0000-0000-0000-0000000000f2') as hidden_attachment_untouched_ok,
       (select array_agg(id order by id) from public_posts where id in (select post from v28src))
         = array['28000000-0000-0000-0000-0000000000e1', '28000000-0000-0000-0000-0000000000e3']::uuid[] as public_rows_ok,
       (select club_tag_slugs = array['v28-vecais-demo'] from public_posts where id = '28000000-0000-0000-0000-0000000000e3')
         as demo_tag_in_view_ok,
       (select is_demo from club_tags where slug = 'v28-vecais-demo') and not (select is_demo from club_tags where slug = 'v28-vecais-priv')
         as tag_demo_flag_ok,
       not exists (select 1 from channels ch join clubs c on c.id = ch.club_id where ch.kind = 'forum' and not c.is_main)
         as club_forums_deleted_ok,
       (select result->>'posts' = '4' and result->>'hidden' = '1' and result->>'channels' = '3' and result->>'club_tags' = '1'
        from r186) as counts_ok,
       (select result->>'posts' = '0' and result->>'post_club_tags' = '0' from r186b) as second_run_noop_ok;
rollback;

\echo '187. v28 pārcelšana: publicējama tēma ar pielikumu grupas mapē P0001, nekas netiek pārcelts'
begin;
select pg_temp.v28_fixture();
create temp table v28src2 as select pg_temp.v28_legacy('v28-vecais-fails', 'public', false) as club;
insert into attachments (id, uploader_id, club_id, path, file_name, mime_type, size_bytes)
select '28000000-0000-0000-0000-0000000000f3', pg_temp.v28('au'), club,
       club || '/' || pg_temp.v28('au') || '/' || gen_random_uuid() || '.png', 'b.png', 'image/png', 10
from v28src2;
select pg_temp.v28_legacy_post('28000000-0000-0000-0000-0000000000e5', club, false, '28000000-0000-0000-0000-0000000000f3') from v28src2;
select pg_temp.try_msg('select vaibo_move_forum_to_main()')
         = 'P0001 Tēmai ar pielikumu vispirms jāpārvieto fails uz galvenās grupas mapi' as refused_ok,
       (select club_id = (select club from v28src2) from posts where id = '28000000-0000-0000-0000-0000000000e5') as not_moved_ok,
       exists (select 1 from channels where club_id = (select club from v28src2) and kind = 'forum') as forum_kept_ok;
rollback;

\echo '188. v28 skati: public_posts kolonnas kā v18 plus club_tags un club_tag_slugs; public_club_tags rāda privātas grupas birku tikai ar neizdzēstu tēmu; viesis lasa skatus, tabulas 42501; ienācis lasa visas birkas'
begin;
select pg_temp.v28_fixture();
insert into clubs (slug, name, visibility) values ('v28-tuksa', 'V28 tukšā', 'private');
select vaibo_set_post_club_tags(pg_temp.v28('ga'), pg_temp.v28('post'), array[pg_temp.v28_tag('v28-priv'), pg_temp.v28_tag('v28-publ')]);
select pg_temp.v25_supabase();
\ir migrations/20261213060100_v28_main_forum_rls.sql
create temp table r188 (label text, state text);
grant insert, select on r188 to anon, authenticated;
set local role anon;
insert into r188 values
  ('a_post_tags', (select club_tags::text from public_posts where id = pg_temp.v28('post'))),
  ('b_post_slugs', (select club_tag_slugs::text from public_posts where id = pg_temp.v28('post'))),
  ('c_tag_list', (select string_agg(slug || ':' || post_count || ':' || color || ':' || club_slug, ',' order by slug)
                  from public_club_tags where slug like 'v28-%')),
  ('d_club_tags_table', pg_temp.try_sql('select * from club_tags')),
  ('e_post_club_tags_table', pg_temp.try_sql('select * from post_club_tags'));
reset role;
update posts set deleted_at = now() where id = pg_temp.v28('post');
set local role anon;
insert into r188 values
  ('f_after_delete', (select string_agg(slug || ':' || post_count, ',' order by slug) from public_club_tags where slug like 'v28-%'));
reset role;
select pg_temp.v28_as('out');
set local role authenticated;
insert into r188 values
  ('g_member_reads_all', (select string_agg(slug, ',' order by slug) from club_tags where slug like 'v28-%'));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r188;
select (select array_agg(state order by label) from r188)
       = array['[{"name": "V28 privātā", "slug": "v28-priv", "color": "kirsis"}, {"name": "V28 publiskā", "slug": "v28-publ", "color": "zale"}]',
               '{v28-priv,v28-publ}',
               'v28-priv:1:kirsis:v28-priv,v28-publ:1:zale:v28-publ',
               '42501', '42501',
               'v28-publ:0',
               'v28-priv,v28-publ,v28-tuksa'] as states_ok,
       (select array_agg(column_name::text order by ordinal_position) from information_schema.columns where table_name = 'public_posts')
         = array['id', 'club_id', 'club_slug', 'club_name', 'club_color', 'title', 'body', 'tags', 'score', 'author',
                 'reply_count', 'created_at', 'gif_id', 'attachment_id', 'club_tags', 'club_tag_slugs'] as post_columns_ok,
       (select array_agg(column_name::text order by ordinal_position) from information_schema.columns where table_name = 'public_club_tags')
         = array['slug', 'name', 'club_slug', 'club_name', 'color', 'post_count', 'club_id'] as tag_columns_ok;
rollback;

\echo '189. v28 delete_demo_data: demo grupas birka izdzēsta, ne-demo birka paliek, rezultātā club_tags'
begin;
insert into clubs (slug, name, is_demo) values ('v28-demo-dzest', 'Demo dzēšana', true);
insert into clubs (slug, name) values ('v28-paliek', 'Paliek');
create temp table r189 as select delete_demo_data() as result;
select (select result ? 'club_tags' and (result->>'club_tags')::integer >= 1 from r189) as result_ok,
       not exists (select 1 from club_tags where is_demo) as demo_tags_gone_ok,
       exists (select 1 from club_tags where slug = 'v28-paliek') as real_tag_kept_ok;
rollback;

\echo '190. v28b: ne-biedrs neredz privātas grupas birku bez tēmām, ar publisku tēmu redz; biedrs redz savas grupas birkas (saskarnes vaicājums); created_by nevienam nav lasāms 42501; izdzēstas tēmas post_club_tags redz tikai globālais administrators'
begin;
select pg_temp.v28_fixture();
insert into clubs (id, slug, name, visibility, created_by)
values ('28000000-0000-0000-0000-0000000000c3', 'v28-tuksa', 'V28 tukšā', 'private', pg_temp.v28('ad'));
select vaibo_set_post_club_tags(pg_temp.v28('au'), pg_temp.v28('post'), array[pg_temp.v28_tag('v28-priv')]);
select vaibo_set_post_club_tags(pg_temp.v28('out'), pg_temp.v28('post2'), array[pg_temp.v28_tag('v28-publ')]);
update posts set deleted_at = now() where id = pg_temp.v28('post2');
select pg_temp.v25_supabase();
\ir migrations/20261213060100_v28_main_forum_rls.sql
\ir migrations/20261213060300_v28b_forum_tags_hardening_rls.sql
create temp table r190 (label text, state text);
grant insert, select on r190 to anon, authenticated;
select pg_temp.v28_as('out');
set local role authenticated;
insert into r190 values
  ('a_outsider_tags', (select string_agg(slug, ',' order by slug) from club_tags where slug like 'v28-%')),
  ('b_outsider_created_by', pg_temp.try_sql('select created_by from club_tags')),
  ('c_outsider_post_tags', (select count(*)::text from post_club_tags where post_id in (pg_temp.v28('post'), pg_temp.v28('post2')))),
  ('d_outsider_star', pg_temp.try_sql('select * from club_tags'));
reset role;
select pg_temp.v28_as('ad');
set local role authenticated;
insert into r190 values
  ('e_member_ui_query', (select string_agg(t.slug || ':' || c.name, ',' order by t.created_at, t.slug)
                         from club_tags t join clubs c on c.id = t.club_id
                         where t.club_id in ('28000000-0000-0000-0000-0000000000c1', '28000000-0000-0000-0000-0000000000c3'))),
  ('f_member_created_by', pg_temp.try_sql('select created_by from club_tags')),
  ('g_post_club_tags_created_by', pg_temp.try_sql('select created_by from post_club_tags'));
reset role;
select pg_temp.v28_as('ga');
set local role authenticated;
insert into r190 values
  ('h_admin_deleted_post_tags', (select count(*)::text from post_club_tags where post_id = pg_temp.v28('post2'))),
  ('i_admin_created_by', pg_temp.try_sql('select created_by from club_tags'));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r190;
select (select array_agg(state order by label) from r190)
       = array['v28-priv,v28-publ', '42501', '1', '42501',
               'v28-priv:V28 privātā,v28-tuksa:V28 tukšā', '42501', '42501',
               '1', '42501'] as states_ok,
       not exists (select 1 from information_schema.column_privileges
                   where table_name in ('club_tags', 'post_club_tags') and column_name = 'created_by'
                     and grantee in ('anon', 'authenticated') and privilege_type = 'SELECT') as created_by_no_grant_ok;
rollback;

\echo '191. v28b vaibo_create_club_tag: kļūdu teksti ar punktu, "defises"'
begin;
select pg_temp.v28_fixture();
select pg_temp.try_msg(format('select vaibo_create_club_tag(null, %L, %L, %L)', pg_temp.v28('Q'), 'v28-x', 'X')) = 'P0001 Vispirms ienāc.' as no_user_ok,
       pg_temp.try_msg(format('select vaibo_create_club_tag(%L, gen_random_uuid(), %L, %L)', pg_temp.v28('out'), 'v28-x', 'X')) = 'P0001 Grupa nav atrasta.' as no_club_ok,
       pg_temp.try_msg(format('select vaibo_create_club_tag(%L, %L, %L, %L)', pg_temp.v28('au'), pg_temp.v28('Q'), 'v28-x', 'X'))
         = 'P0001 Birku var izveidot tikai grupas administrators.' as not_admin_ok,
       pg_temp.try_msg(format('select vaibo_create_club_tag(%L, %L, %L, %L)', pg_temp.v28('out'), pg_temp.v28('Q'), 'A_B', 'X'))
         = 'P0001 Birkas adresē var būt 2 līdz 30 mazie latīņu burti, cipari vai defises.' as slug_text_ok;
rollback;

-- ============================================================
-- v29: grupas birkas dzēšana (supabase/migrations/20261213070000_v29_club_tag_delete_core.sql un _rls.sql)
-- ============================================================
\echo '192. v29 vaibo_delete_club_tag: biedrs, citas grupas administrators, bez lietotāja, nezināma birka P0001; grupas administrators dzēš (saite prom, tēma paliek, limits atbrīvots); globālais dzēš; pēdējā birka P0001'
begin;
select pg_temp.v28_fixture();
select vaibo_create_club_tag(pg_temp.v28('ad'), pg_temp.v28('P'), 'v29-a', 'V29 A');
select vaibo_create_club_tag(pg_temp.v28('ad'), pg_temp.v28('P'), 'v29-b', 'V29 B');
select vaibo_set_post_club_tags(pg_temp.v28('au'), pg_temp.v28('post'), array[pg_temp.v28_tag('v29-a'), pg_temp.v28_tag('v28-priv')]);
create temp table r192 (label text, state text);
-- Katrs solis atsevišķā vaicājumā: v28_tag ir stable un vienā vaicājumā neredz iepriekšējā soļa izmaiņas.
insert into r192 values ('a_limit_full', pg_temp.try_msg(format('select vaibo_create_club_tag(%L, %L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), 'v29-c', 'V29 C')));
insert into r192 values ('b_no_user', pg_temp.try_msg(format('select vaibo_delete_club_tag(null, %L)', pg_temp.v28_tag('v29-a'))));
insert into r192 values ('c_unknown_tag', pg_temp.try_msg(format('select vaibo_delete_club_tag(%L, gen_random_uuid())', pg_temp.v28('ad'))));
insert into r192 values ('d_member', pg_temp.try_msg(format('select vaibo_delete_club_tag(%L, %L)', pg_temp.v28('au'), pg_temp.v28_tag('v29-a'))));
insert into r192 values ('e_other_club_admin', pg_temp.try_msg(format('select vaibo_delete_club_tag(%L, %L)', pg_temp.v28('out'), pg_temp.v28_tag('v29-a'))));
insert into r192 values ('f_club_admin', pg_temp.try_msg(format('select vaibo_delete_club_tag(%L, %L)', pg_temp.v28('ad'), pg_temp.v28_tag('v29-a'))));
insert into r192 values ('g_limit_freed', pg_temp.try_msg(format('select vaibo_create_club_tag(%L, %L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), 'v29-c', 'V29 C')));
insert into r192 values ('h_global_admin_b', pg_temp.try_msg(format('select vaibo_delete_club_tag(%L, %L)', pg_temp.v28('ga'), pg_temp.v28_tag('v29-b'))));
insert into r192 values ('i_global_admin_c', pg_temp.try_msg(format('select vaibo_delete_club_tag(%L, %L)', pg_temp.v28('ga'), pg_temp.v28_tag('v29-c'))));
insert into r192 values ('j_last_club_admin', pg_temp.try_msg(format('select vaibo_delete_club_tag(%L, %L)', pg_temp.v28('ad'), pg_temp.v28_tag('v28-priv'))));
insert into r192 values ('k_last_global_admin', pg_temp.try_msg(format('select vaibo_delete_club_tag(%L, %L)', pg_temp.v28('ga'), pg_temp.v28_tag('v28-priv'))));
select string_agg(label || '=' || state, ' | ' order by label) as states from r192;
select (select array_agg(state order by label) from r192)
       = array['P0001 Grupai var būt ne vairāk kā 3 birkas', 'P0001 Vispirms ienāc.', 'P0001 Birka nav atrasta.',
               'P0001 Birku var dzēst tikai grupas administrators.', 'P0001 Birku var dzēst tikai grupas administrators.',
               'ok', 'ok', 'ok', 'ok',
               'P0001 Grupai jāpaliek vismaz vienai birkai.', 'P0001 Grupai jāpaliek vismaz vienai birkai.'] as states_ok,
       pg_temp.v28_post_tags(pg_temp.v28('post')) = array['v28-priv'] as link_gone_ok,
       exists (select 1 from posts where id = pg_temp.v28('post') and deleted_at is null) as post_stays_ok,
       (select array_agg(slug order by slug) from club_tags where club_id = pg_temp.v28('P')) = array['v28-priv'] as one_tag_left_ok,
       (select array_agg(slug order by slug) from club_tags where club_id = pg_temp.v28('Q')) = array['v28-publ'] as other_club_untouched_ok;
rollback;

\echo '193. v29 rpc_delete_club_tag: biedrs P0001, grupas administrators der; tiešs delete un vaibo_delete_club_tag 42501; viesis 42501'
begin;
select pg_temp.v28_fixture();
select vaibo_create_club_tag(pg_temp.v28('ad'), pg_temp.v28('P'), 'v29-a', 'V29 A');
select vaibo_create_club_tag(pg_temp.v28('ad'), pg_temp.v28('P'), 'v29-b', 'V29 B');
select pg_temp.v25_supabase();
\ir migrations/20261213060100_v28_main_forum_rls.sql
\ir migrations/20261213060300_v28b_forum_tags_hardening_rls.sql
\ir migrations/20261213070100_v29_club_tag_delete_rls.sql
select pg_temp.v28_tag('v29-a') as v29_tag_a, pg_temp.v28_tag('v29-b') as v29_tag_b \gset
create temp table r193 (label text, state text);
grant insert, select on r193 to anon, authenticated;
select pg_temp.v28_as('au');
set local role authenticated;
insert into r193 values
  ('a_member_rpc', pg_temp.try_msg(format('select rpc_delete_club_tag(%L)', :'v29_tag_a'))),
  ('b_direct_delete', pg_temp.try_sql(format('delete from club_tags where club_id = %L', pg_temp.v28('P')))),
  ('c_core_fn', pg_temp.try_sql(format('select vaibo_delete_club_tag(%L, %L)', pg_temp.v28('ad'), :'v29_tag_a')));
reset role;
select pg_temp.v28_as('ad');
set local role authenticated;
insert into r193 values
  ('d_admin_rpc', pg_temp.try_msg(format('select rpc_delete_club_tag(%L)', :'v29_tag_a')));
reset role;
set local role anon;
insert into r193 values
  ('e_anon_rpc', pg_temp.try_sql(format('select rpc_delete_club_tag(%L)', :'v29_tag_b')));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r193;
select (select array_agg(state order by label) from r193)
       = array['P0001 Birku var dzēst tikai grupas administrators.', '42501', '42501', 'ok', '42501'] as states_ok,
       (select array_agg(slug order by slug) from club_tags where club_id = pg_temp.v28('P')) = array['v28-priv', 'v29-b'] as tags_left_ok;
rollback;

-- ============================================================
-- v30 (punkts 30): grupas administratora iestatījumi (supabase/migrations/20261213080000_v30_club_admin_core.sql un _rls.sql)
-- ============================================================
-- v28 fikstūra plus P: a2 otrs administrators, m2 otrs biedrs. au ir P biedrs, ad P administrators, out Q administrators.
create or replace function pg_temp.v30(p text) returns uuid
language sql immutable as $$
  select (case p
    when 'a2' then '00000000-0000-0000-0000-0000000030a1'
    when 'm2' then '00000000-0000-0000-0000-0000000030b1'
    else pg_temp.v28(p)::text
  end)::uuid
$$;

create or replace function pg_temp.v30_as(p text) returns void
language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(pg_temp.v30(p)::text, ''), true)
$$;

create or replace function pg_temp.v30_fixture() returns void
language plpgsql as $$
begin
  perform pg_temp.v28_fixture();
  insert into profiles (id, username) values (pg_temp.v30('a2'), 'v30_otrs_admins'), (pg_temp.v30('m2'), 'v30_otrs_biedrs');
  insert into club_members (club_id, user_id, role) values
    (pg_temp.v28('P'), pg_temp.v30('a2'), 'admin'),
    (pg_temp.v28('P'), pg_temp.v30('m2'), 'member');
end $$;

-- Rindu skaits pēc DML vai SQLSTATE. RLS atteikums update un delete gadījumā ir 0 rindu bez kļūdas.
create or replace function pg_temp.v30_rows(p_sql text) returns text
language plpgsql as $$
declare
  v_rows integer;
begin
  execute p_sql;
  get diagnostics v_rows = row_count;
  return v_rows::text;
exception when others then
  return sqlstate;
end $$;

-- Supabase makets clubs un club_members politikām (v2_rls read_*), pēc tam v30 rls fails ar leave_club un edit_club.
create or replace function pg_temp.v30_supabase() returns void
language plpgsql as $$
begin
  perform pg_temp.v25_supabase();
  alter table clubs enable row level security;
  alter table club_members enable row level security;
  create policy read_clubs on clubs for select to authenticated using (can_read_club(id));
  create policy read_members on club_members for select to authenticated using (can_read_club(club_id));
  grant select, delete on club_members to authenticated;
end $$;

\echo '194. v30 vaibo_remove_club_member: bez lietotāja, nezināma grupa, biedrs, citas grupas administrators, galvenā grupa, sevi, administratoru, ne-biedru P0001; grupas administrators un globālais izņem biedru'
begin;
select pg_temp.v30_fixture();
create temp table r194 (label text, state text);
insert into r194 values ('a_no_user', pg_temp.try_msg(format('select vaibo_remove_club_member(null, %L, %L)', pg_temp.v28('P'), pg_temp.v28('au'))));
insert into r194 values ('b_unknown_club', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, gen_random_uuid(), %L)', pg_temp.v28('ad'), pg_temp.v28('au'))));
insert into r194 values ('c_member', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L)', pg_temp.v28('au'), pg_temp.v28('P'), pg_temp.v30('m2'))));
insert into r194 values ('d_other_club_admin', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L)', pg_temp.v28('out'), pg_temp.v28('P'), pg_temp.v28('au'))));
insert into r194 values ('e_main_club', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L)', pg_temp.v28('ga'), pg_temp.v28_main(), pg_temp.v28('au'))));
insert into r194 values ('f_self', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('ad'))));
insert into r194 values ('g_admin_target', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v30('a2'))));
insert into r194 values ('h_not_member', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('out'))));
insert into r194 values ('i_club_admin', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('au'))));
insert into r194 values ('j_global_admin', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L)', pg_temp.v28('ga'), pg_temp.v28('P'), pg_temp.v30('m2'))));
select string_agg(label || '=' || state, ' | ' order by label) as states from r194;
select (select array_agg(state order by label) from r194)
       = array['P0001 Vispirms ienāc.', 'P0001 Biedrus var izņemt tikai grupas kapteinis.',
               'P0001 Biedrus var izņemt tikai grupas kapteinis.', 'P0001 Biedrus var izņemt tikai grupas kapteinis.',
               'P0001 No galvenās grupas biedrus izņemt nevar.', 'P0001 Sevi izņemt nevar.',
               'P0001 Vispirms noņem kapteiņa lomu.', 'P0001 Lietotājs nav grupas biedrs.', 'ok', 'ok'] as states_ok,
       (select array_agg(user_id order by user_id) from club_members where club_id = pg_temp.v28('P'))
         = array[pg_temp.v28('ad'), pg_temp.v30('a2')] as only_admins_left_ok,
       exists (select 1 from club_members where club_id = pg_temp.v28_main() and user_id = pg_temp.v28('au')) as main_membership_kept_ok;
rollback;

\echo '195. v30 rpc_remove_club_member un leave_club: administrators tieši dzēš biedra un otra administratora rindu 0 rindu; rpc der; biedrs ar rpc P0001; biedrs iziet pats 1 rinda; vaibo_remove_club_member un viesis 42501'
begin;
select pg_temp.v30_fixture();
select pg_temp.v30_supabase();
\ir migrations/20261213080100_v30_club_admin_rls.sql
create temp table r195 (label text, state text);
grant insert, select on r195 to anon, authenticated;
select pg_temp.v30_as('ad');
set local role authenticated;
insert into r195 values
  ('a_direct_delete_member', pg_temp.v30_rows(format('delete from club_members where club_id = %L and user_id = %L', pg_temp.v28('P'), pg_temp.v28('au')))),
  ('b_direct_delete_admin', pg_temp.v30_rows(format('delete from club_members where club_id = %L and user_id = %L', pg_temp.v28('P'), pg_temp.v30('a2')))),
  ('c_core_fn', pg_temp.try_sql(format('select vaibo_remove_club_member(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('au'))));
insert into r195 values
  ('d_admin_rpc', pg_temp.try_msg(format('select rpc_remove_club_member(%L, %L)', pg_temp.v28('P'), pg_temp.v28('au'))));
reset role;
select pg_temp.v30_as('m2');
set local role authenticated;
insert into r195 values
  ('e_member_rpc', pg_temp.try_msg(format('select rpc_remove_club_member(%L, %L)', pg_temp.v28('P'), pg_temp.v30('a2'))));
insert into r195 values
  ('f_member_leaves_directly', pg_temp.v30_rows(format('delete from club_members where club_id = %L and user_id = %L', pg_temp.v28('P'), pg_temp.v30('m2'))));
reset role;
set local role anon;
insert into r195 values
  ('g_anon_rpc', pg_temp.try_sql(format('select rpc_remove_club_member(%L, %L)', pg_temp.v28('P'), pg_temp.v30('a2'))));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r195;
select (select array_agg(state order by label) from r195)
       = array['0', '0', '42501', 'ok', 'P0001 Biedrus var izņemt tikai grupas kapteinis.', '1', '42501'] as states_ok,
       (select array_agg(user_id order by user_id) from club_members where club_id = pg_temp.v28('P'))
         = array[pg_temp.v28('ad'), pg_temp.v30('a2')] as only_admins_left_ok,
       (select qual from pg_policies where tablename = 'club_members' and policyname = 'leave_club') = '(user_id = auth.uid())' as policy_own_row_ok;
rollback;

\echo '196. v30 vaibo_rename_club_tag: bez lietotāja, nezināma birka, biedrs, citas grupas administrators, tukšs un garš nosaukums, dublikāts grupā P0001; administrators pārdēvē (atstarpes nogrieztas, adrese paliek), savs nosaukums der, globālais der; izveide ar dublikātu P0001, citā grupā der'
begin;
select pg_temp.v30_fixture();
select vaibo_create_club_tag(pg_temp.v28('ad'), pg_temp.v28('P'), 'v30-b', 'V30 B');
create temp table r196 (label text, state text);
insert into r196 values ('a_no_user', pg_temp.try_msg(format('select vaibo_rename_club_tag(null, %L, %L)', pg_temp.v28_tag('v30-b'), 'X')));
insert into r196 values ('b_unknown_tag', pg_temp.try_msg(format('select vaibo_rename_club_tag(%L, gen_random_uuid(), %L)', pg_temp.v28('ad'), 'X')));
insert into r196 values ('c_member', pg_temp.try_msg(format('select vaibo_rename_club_tag(%L, %L, %L)', pg_temp.v28('au'), pg_temp.v28_tag('v30-b'), 'X')));
insert into r196 values ('d_other_club_admin', pg_temp.try_msg(format('select vaibo_rename_club_tag(%L, %L, %L)', pg_temp.v28('out'), pg_temp.v28_tag('v30-b'), 'X')));
insert into r196 values ('e_blank', pg_temp.try_msg(format('select vaibo_rename_club_tag(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28_tag('v30-b'), '   ')));
insert into r196 values ('f_long', pg_temp.try_msg(format('select vaibo_rename_club_tag(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28_tag('v30-b'), repeat('a', 31))));
insert into r196 values ('g_duplicate', pg_temp.try_msg(format('select vaibo_rename_club_tag(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28_tag('v30-b'), 'v28 privātā')));
insert into r196 values ('h_club_admin', pg_temp.try_msg(format('select vaibo_rename_club_tag(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28_tag('v30-b'), '  Jaunais  ')));
insert into r196 values ('i_same_name_own', pg_temp.try_msg(format('select vaibo_rename_club_tag(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28_tag('v30-b'), 'jaunais')));
insert into r196 values ('j_global_admin', pg_temp.try_msg(format('select vaibo_rename_club_tag(%L, %L, %L)', pg_temp.v28('ga'), pg_temp.v28_tag('v28-priv'), 'Globālā')));
insert into r196 values ('k_create_duplicate', pg_temp.try_msg(format('select vaibo_create_club_tag(%L, %L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), 'v30-c', 'JAUNAIS')));
insert into r196 values ('l_create_other_club', pg_temp.try_msg(format('select vaibo_create_club_tag(%L, %L, %L, %L)', pg_temp.v28('out'), pg_temp.v28('Q'), 'v30-q', 'Jaunais')));
select string_agg(label || '=' || state, ' | ' order by label) as states from r196;
select (select array_agg(state order by label) from r196)
       = array['P0001 Vispirms ienāc.', 'P0001 Birka nav atrasta.',
               'P0001 Birku var pārdēvēt tikai grupas kapteinis.', 'P0001 Birku var pārdēvēt tikai grupas kapteinis.',
               'P0001 Birkas nosaukumā var būt 1 līdz 30 zīmes.', 'P0001 Birkas nosaukumā var būt 1 līdz 30 zīmes.',
               'P0001 Grupai jau ir birka ar tādu nosaukumu.', 'ok', 'ok', 'ok',
               'P0001 Grupai jau ir birka ar tādu nosaukumu.', 'ok'] as states_ok,
       (select array_agg(slug || ':' || name order by slug) from club_tags where club_id = pg_temp.v28('P'))
         = array['v28-priv:Globālā', 'v30-b:jaunais'] as names_ok,
       pg_temp.try_sql(format('insert into club_tags (club_id, slug, name) values (%L, %L, %L)', pg_temp.v28('P'), 'v30-d', 'JAUNAIS')) = '23505' as unique_index_ok;
rollback;

\echo '197. v30 rpc_rename_club_tag: biedrs P0001, administrators der; tiešs update un vaibo_rename_club_tag 42501; viesis 42501'
begin;
select pg_temp.v30_fixture();
select pg_temp.v30_supabase();
\ir migrations/20261213060100_v28_main_forum_rls.sql
\ir migrations/20261213060300_v28b_forum_tags_hardening_rls.sql
\ir migrations/20261213080100_v30_club_admin_rls.sql
select pg_temp.v28_tag('v28-priv') as v30_tag \gset
create temp table r197 (label text, state text);
grant insert, select on r197 to anon, authenticated;
select pg_temp.v30_as('au');
set local role authenticated;
insert into r197 values
  ('a_member_rpc', pg_temp.try_msg(format('select rpc_rename_club_tag(%L, %L)', :'v30_tag', 'Biedra'))),
  ('b_direct_update', pg_temp.try_sql(format('update club_tags set name = %L where id = %L', 'Tieši', :'v30_tag'))),
  ('c_core_fn', pg_temp.try_sql(format('select vaibo_rename_club_tag(%L, %L, %L)', pg_temp.v28('ad'), :'v30_tag', 'Kodols')));
reset role;
select pg_temp.v30_as('ad');
set local role authenticated;
insert into r197 values
  ('d_admin_rpc', pg_temp.try_msg(format('select rpc_rename_club_tag(%L, %L)', :'v30_tag', 'Kapteiņa')));
reset role;
set local role anon;
insert into r197 values
  ('e_anon_rpc', pg_temp.try_sql(format('select rpc_rename_club_tag(%L, %L)', :'v30_tag', 'Viesis')));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r197;
select (select array_agg(state order by label) from r197)
       = array['P0001 Birku var pārdēvēt tikai grupas kapteinis.', '42501', '42501', 'ok', '42501'] as states_ok,
       (select name from club_tags where id = :'v30_tag') = 'Kapteiņa' as renamed_once_ok;
rollback;

\echo '198. v30 ziņojums par grupas birku: biedrs par savas grupas birku, ne-biedrs par publiskas grupas birku, globālais der; ne-biedrs par privātas grupas birku bez tēmām un neesoša birka P0001; ar publisku tēmu der; nezināms veids 23514'
begin;
select pg_temp.v30_fixture();
create temp table r198 (label text, state text);
create or replace function pg_temp.v30_report(p_user text, p_type text, p_target uuid) returns text
language sql as $$
  select pg_temp.try_msg(format('insert into reports (reporter_id, target_type, target_id, reason) values (%L, %L, %L, %L)',
                                pg_temp.v30(p_user), p_type, p_target, 'Aizskarošs nosaukums'))
$$;
insert into r198 values ('a_member_own_club', pg_temp.v30_report('au', 'club_tag', pg_temp.v28_tag('v28-priv')));
insert into r198 values ('b_outsider_public_club', pg_temp.v30_report('ad', 'club_tag', pg_temp.v28_tag('v28-publ')));
insert into r198 values ('c_global_admin', pg_temp.v30_report('ga', 'club_tag', pg_temp.v28_tag('v28-priv')));
insert into r198 values ('d_outsider_private_club', pg_temp.v30_report('out', 'club_tag', pg_temp.v28_tag('v28-priv')));
insert into r198 values ('e_unknown_tag', pg_temp.v30_report('au', 'club_tag', gen_random_uuid()));
select vaibo_set_post_club_tags(pg_temp.v28('au'), pg_temp.v28('post'), array[pg_temp.v28_tag('v28-priv')]);
insert into r198 values ('f_outsider_tag_in_public_post', pg_temp.v30_report('out', 'club_tag', pg_temp.v28_tag('v28-priv')));
insert into r198 values ('g_unknown_type', left(pg_temp.v30_report('au', 'club', pg_temp.v28_tag('v28-priv')), 5));
select string_agg(label || '=' || state, ' | ' order by label) as states from r198;
select (select array_agg(state order by label) from r198)
       = array['ok', 'ok', 'ok', 'P0001 Birka nav atrasta.', 'P0001 Birka nav atrasta.', 'ok', '23514'] as states_ok,
       (select count(*) from reports where target_type = 'club_tag') = 4 as four_reports_ok;
rollback;

\echo '199. v30 clubs update: administrators maina savas grupas nosaukumu 1 rinda; svešu grupu, biedrs savu grupu, ne-administrators galveno grupu 0 rindu; is_main, slug, kind, created_by, invite_code 42501; klase publiska un galvenā privāta 23514; globālais maina galvenās grupas aprakstu'
begin;
select pg_temp.v30_fixture();
insert into clubs (id, slug, name, kind, created_by)
values ('30000000-0000-0000-0000-0000000000c3', 'v30-klase', 'V30 klase', 'class', pg_temp.v28('ad'));
select pg_temp.v30_supabase();
\ir migrations/20261213080100_v30_club_admin_rls.sql
create temp table r199 (label text, state text);
grant insert, select on r199 to anon, authenticated;
select pg_temp.v30_as('ad');
set local role authenticated;
insert into r199 values
  ('a_own_name', pg_temp.v30_rows(format('update clubs set name = %L where id = %L', 'V30 jaunais', pg_temp.v28('P')))),
  ('b_foreign_club', pg_temp.v30_rows(format('update clubs set name = %L where id = %L', 'Svešā', pg_temp.v28('Q')))),
  ('c_is_main', pg_temp.v30_rows(format('update clubs set is_main = true where id = %L', pg_temp.v28('P')))),
  ('d_slug', pg_temp.v30_rows(format('update clubs set slug = %L where id = %L', 'v30-cits', pg_temp.v28('P')))),
  ('e_kind', pg_temp.v30_rows(format('update clubs set kind = %L where id = %L', 'class', pg_temp.v28('P')))),
  ('f_created_by', pg_temp.v30_rows(format('update clubs set created_by = %L where id = %L', pg_temp.v28('out'), pg_temp.v28('P')))),
  ('g_invite_code', pg_temp.v30_rows(format('update clubs set invite_code = %L where id = %L', 'aaaaaaaaaaaa', pg_temp.v28('P')))),
  ('h_class_public', pg_temp.v30_rows(format('update clubs set visibility = %L where id = %L', 'public', '30000000-0000-0000-0000-0000000000c3')));
reset role;
select pg_temp.v30_as('au');
set local role authenticated;
insert into r199 values
  ('i_member_own_club', pg_temp.v30_rows(format('update clubs set description = %L where id = %L', 'Biedrs', pg_temp.v28('P')))),
  ('j_member_main_club', pg_temp.v30_rows(format('update clubs set description = %L where id = %L', 'Biedrs', pg_temp.v28_main())));
reset role;
select pg_temp.v30_as('ga');
set local role authenticated;
insert into r199 values
  ('k_main_private', pg_temp.v30_rows(format('update clubs set visibility = %L where id = %L', 'private', pg_temp.v28_main()))),
  ('l_main_description', pg_temp.v30_rows(format('update clubs set description = %L where id = %L', 'Globālā apraksts', pg_temp.v28_main())));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r199;
select (select array_agg(state order by label) from r199)
       = array['1', '0', '42501', '42501', '42501', '42501', '42501', '23514', '0', '0', '23514', '1'] as states_ok,
       (select name from clubs where id = pg_temp.v28('P')) = 'V30 jaunais' as own_renamed_ok,
       (select name from clubs where id = pg_temp.v28('Q')) = 'V28 publiskā' as foreign_unchanged_ok,
       (select visibility from clubs where is_main) = 'public' as main_public_ok,
       pg_temp.try_sql('update clubs set visibility = ''private'' where is_main') = '23514' as main_public_check_ok;
rollback;

\echo '200. v30 vaibo_rotate_club_invite: bez lietotāja, biedrs, citas grupas administrators, galvenā grupa P0001; administrators saņem jaunu 12 zīmju hex kodu, vecais vairs neatrod grupu; globālais der'
begin;
select pg_temp.v30_fixture();
select invite_code as v30_old_code from clubs where id = pg_temp.v28('P') \gset
create temp table r200 (label text, state text);
insert into r200 values ('a_no_user', pg_temp.try_msg(format('select vaibo_rotate_club_invite(null, %L)', pg_temp.v28('P'))));
insert into r200 values ('b_member', pg_temp.try_msg(format('select vaibo_rotate_club_invite(%L, %L)', pg_temp.v28('au'), pg_temp.v28('P'))));
insert into r200 values ('c_other_club_admin', pg_temp.try_msg(format('select vaibo_rotate_club_invite(%L, %L)', pg_temp.v28('out'), pg_temp.v28('P'))));
insert into r200 values ('d_main_club', pg_temp.try_msg(format('select vaibo_rotate_club_invite(%L, %L)', pg_temp.v28('ga'), pg_temp.v28_main())));
insert into r200 values ('e_club_admin', pg_temp.try_msg(format('select vaibo_rotate_club_invite(%L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'))));
insert into r200 values ('f_global_admin', pg_temp.try_msg(format('select vaibo_rotate_club_invite(%L, %L)', pg_temp.v28('ga'), pg_temp.v28('Q'))));
select string_agg(label || '=' || state, ' | ' order by label) as states from r200;
select (select array_agg(state order by label) from r200)
       = array['P0001 Vispirms ienāc.', 'P0001 Ielūguma kodu maina tikai grupas kapteinis.',
               'P0001 Ielūguma kodu maina tikai grupas kapteinis.', 'P0001 Galvenajai grupai ielūguma koda nav.', 'ok', 'ok'] as states_ok,
       (select invite_code ~ '^[0-9a-f]{12}$' and invite_code <> :'v30_old_code' from clubs where id = pg_temp.v28('P')) as new_code_format_ok,
       not exists (select 1 from clubs where invite_code = :'v30_old_code') as old_code_gone_ok;
rollback;

\echo '201. v30 rpc_rotate_club_invite: biedrs P0001; administrators saņem kodu; rpc_join_by_invite ar veco kodu P0001, ar jauno der; vaibo_rotate_club_invite un viesis 42501'
begin;
select pg_temp.v30_fixture();
select invite_code as v30_old_code from clubs where id = pg_temp.v28('P') \gset
select pg_temp.v30_supabase();
-- rpc_join_by_invite burtiska kopija no 20261207100100_v2_rls.sql: viss v2 rls fails lokāli neielādējas (skati jau mainīti).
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
grant execute on function rpc_join_by_invite(text) to authenticated;
\ir migrations/20261213080100_v30_club_admin_rls.sql
create temp table r201 (label text, state text);
grant insert, select on r201 to anon, authenticated;
select pg_temp.v30_as('au');
set local role authenticated;
insert into r201 values
  ('a_member_rpc', pg_temp.try_msg(format('select rpc_rotate_club_invite(%L)', pg_temp.v28('P')))),
  ('b_core_fn', pg_temp.try_sql(format('select vaibo_rotate_club_invite(%L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'))));
reset role;
select pg_temp.v30_as('ad');
set local role authenticated;
select rpc_rotate_club_invite(pg_temp.v28('P')) as v30_new_code \gset
reset role;
select pg_temp.v30_as('out');
set local role authenticated;
insert into r201 values
  ('c_join_old_code', pg_temp.try_msg(format('select rpc_join_by_invite(%L)', :'v30_old_code'))),
  ('d_join_new_code', pg_temp.try_msg(format('select rpc_join_by_invite(%L)', :'v30_new_code')));
reset role;
set local role anon;
insert into r201 values
  ('e_anon_rpc', pg_temp.try_sql(format('select rpc_rotate_club_invite(%L)', pg_temp.v28('P'))));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r201;
select (select array_agg(state order by label) from r201)
       = array['P0001 Ielūguma kodu maina tikai grupas kapteinis.', '42501', 'P0001 Ielūguma kods nav derīgs', 'ok', '42501'] as states_ok,
       :'v30_new_code' ~ '^[0-9a-f]{12}$' and :'v30_new_code' <> :'v30_old_code' as new_code_ok,
       exists (select 1 from club_members where club_id = pg_temp.v28('P') and user_id = pg_temp.v28('out')) as joined_with_new_code_ok;
rollback;

-- ============================================================
-- v30b: kapteiņu aizsardzība (supabase/migrations/20261213080200_v30b_captain_guard_core.sql un _rls.sql)
-- ============================================================
-- P dibinātājs ir ad (created_by), a2 ir otrs kapteinis bez dibinātāja tiesībām.
-- Lietotāja pieprasījums kā PostgREST: request.jwt.claims ar role authenticated un sub (guard_member_change to prasa).
create or replace function pg_temp.v30_claims(p text) returns void
language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(pg_temp.v30(p)::text, ''), true),
         set_config('request.jwt.claims', json_build_object('role', 'authenticated', 'sub', pg_temp.v30(p))::text, true)
$$;

\echo '202. v30b vaibo_set_club_admin: biedrs P0001; kapteinis citam kapteinim (dibinātājam) lomu noņemt nevar, tad izņemt nevar; dibinātājs un globālais noņem; sev noņem katrs; pēdējais kapteinis un ne-biedrs P0001'
begin;
select pg_temp.v30_fixture();
create temp table r202 (label text, state text);
insert into r202 values ('a_member', pg_temp.try_msg(format('select vaibo_set_club_admin(%L, %L, %L, false)', pg_temp.v28('au'), pg_temp.v28('P'), pg_temp.v30('a2'))));
insert into r202 values ('b_admin_demotes_founder', pg_temp.try_msg(format('select vaibo_set_club_admin(%L, %L, %L, false)', pg_temp.v30('a2'), pg_temp.v28('P'), pg_temp.v28('ad'))));
insert into r202 values ('c_then_remove_founder', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L)', pg_temp.v30('a2'), pg_temp.v28('P'), pg_temp.v28('ad'))));
insert into r202 values ('d_founder_demotes_admin', pg_temp.try_msg(format('select vaibo_set_club_admin(%L, %L, %L, false)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v30('a2'))));
insert into r202 values ('e_founder_promotes', pg_temp.try_msg(format('select vaibo_set_club_admin(%L, %L, %L, true)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v30('a2'))));
insert into r202 values ('f_global_demotes', pg_temp.try_msg(format('select vaibo_set_club_admin(%L, %L, %L, false)', pg_temp.v28('ga'), pg_temp.v28('P'), pg_temp.v30('a2'))));
insert into r202 values ('g_promote_again', pg_temp.try_msg(format('select vaibo_set_club_admin(%L, %L, %L, true)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v30('a2'))));
insert into r202 values ('h_self_demote', pg_temp.try_msg(format('select vaibo_set_club_admin(%L, %L, %L, false)', pg_temp.v30('a2'), pg_temp.v28('P'), pg_temp.v30('a2'))));
insert into r202 values ('i_last_admin_self', pg_temp.try_msg(format('select vaibo_set_club_admin(%L, %L, %L, false)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('ad'))));
insert into r202 values ('j_not_member', pg_temp.try_msg(format('select vaibo_set_club_admin(%L, %L, %L, true)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('out'))));
select string_agg(label || '=' || state, ' | ' order by label) as states from r202;
select (select array_agg(state order by label) from r202)
       = array['P0001 Administratorus ieceļ tikai grupas administrators', 'P0001 Citam kapteinim lomu noņem tikai grupas dibinātājs.',
               'P0001 Vispirms noņem kapteiņa lomu.', 'ok', 'ok', 'ok', 'ok', 'ok',
               'P0001 Grupai jāpaliek vismaz vienam administratoram', 'P0001 Lietotājs nav grupas biedrs'] as states_ok,
       (select array_agg(user_id::text || ':' || role order by user_id) from club_members where club_id = pg_temp.v28('P'))
         = array[pg_temp.v28('au') || ':member', pg_temp.v28('ad') || ':admin', pg_temp.v30('a2') || ':member', pg_temp.v30('m2') || ':member'] as roles_ok;
rollback;

\echo '203. v30b tiešs update un rpc: kapteinis noņem lomu dibinātājam ar update un rpc_set_club_admin P0001, izņemt ar rpc P0001; dibinātājs noņem ar update der; sev noņem der; vaibo_set_club_admin un viesis 42501'
begin;
select pg_temp.v30_fixture();
insert into profiles (id, username) values ('00000000-0000-0000-0000-0000000030c1', 'v30_tresais');
insert into club_members (club_id, user_id, role) values (pg_temp.v28('P'), '00000000-0000-0000-0000-0000000030c1', 'admin');
select pg_temp.v30_supabase();
create policy set_role on club_members for update to authenticated using (is_club_admin(club_id));
grant update (role) on club_members to authenticated;
\ir migrations/20261213080100_v30_club_admin_rls.sql
\ir migrations/20261213080300_v30b_captain_guard_rls.sql
create temp table r203 (label text, state text);
grant insert, select on r203 to anon, authenticated;
select pg_temp.v30_claims('a2');
set local role authenticated;
insert into r203 values
  ('a_update_founder', pg_temp.try_msg(format('update club_members set role = %L where club_id = %L and user_id = %L', 'member', pg_temp.v28('P'), pg_temp.v28('ad'))));
insert into r203 values
  ('b_rpc_demote_founder', pg_temp.try_msg(format('select rpc_set_club_admin(%L, %L, false)', pg_temp.v28('P'), pg_temp.v28('ad'))));
insert into r203 values
  ('c_rpc_remove_founder', pg_temp.try_msg(format('select rpc_remove_club_member(%L, %L)', pg_temp.v28('P'), pg_temp.v28('ad'))));
insert into r203 values
  ('d_update_other_admin', pg_temp.try_msg(format('update club_members set role = %L where club_id = %L and user_id = %L', 'member', pg_temp.v28('P'), '00000000-0000-0000-0000-0000000030c1')));
insert into r203 values
  ('e_core_fn', pg_temp.try_sql(format('select vaibo_set_club_admin(%L, %L, %L, false)', pg_temp.v30('a2'), pg_temp.v28('P'), pg_temp.v28('ad'))));
insert into r203 values
  ('f_update_self', pg_temp.v30_rows(format('update club_members set role = %L where club_id = %L and user_id = %L', 'member', pg_temp.v28('P'), pg_temp.v30('a2'))));
reset role;
select pg_temp.v30_claims('ad');
set local role authenticated;
insert into r203 values
  ('g_founder_update', pg_temp.v30_rows(format('update club_members set role = %L where club_id = %L and user_id = %L', 'member', pg_temp.v28('P'), '00000000-0000-0000-0000-0000000030c1')));
reset role;
set local role anon;
insert into r203 values
  ('h_anon_rpc', pg_temp.try_sql(format('select rpc_set_club_admin(%L, %L, false)', pg_temp.v28('P'), pg_temp.v28('ad'))));
reset role;
select set_config('request.jwt.claims', '', true);
select string_agg(label || '=' || state, ' | ' order by label) as states from r203;
select (select array_agg(state order by label) from r203)
       = array['P0001 Citam kapteinim lomu noņem tikai grupas dibinātājs.', 'P0001 Citam kapteinim lomu noņem tikai grupas dibinātājs.',
               'P0001 Vispirms noņem kapteiņa lomu.', 'P0001 Citam kapteinim lomu noņem tikai grupas dibinātājs.',
               '42501', '1', '1', '42501'] as states_ok,
       (select array_agg(user_id order by user_id) from club_members where club_id = pg_temp.v28('P') and role = 'admin')
         = array[pg_temp.v28('ad')] as founder_only_admin_ok;
rollback;

\echo '204. v30b izņemšana privātā grupā nomaina ielūguma kodu (12 zīmju hex), publiskā grupā kods paliek'
begin;
select pg_temp.v30_fixture();
insert into club_members (club_id, user_id, role) values (pg_temp.v28('Q'), pg_temp.v30('m2'), 'member');
select invite_code as v30_p_code from clubs where id = pg_temp.v28('P') \gset
select invite_code as v30_q_code from clubs where id = pg_temp.v28('Q') \gset
select vaibo_remove_club_member(pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('au'));
select vaibo_remove_club_member(pg_temp.v28('out'), pg_temp.v28('Q'), pg_temp.v30('m2'));
select (select invite_code ~ '^[0-9a-f]{12}$' and invite_code <> :'v30_p_code' from clubs where id = pg_temp.v28('P')) as private_code_rotated_ok,
       (select invite_code = :'v30_q_code' from clubs where id = pg_temp.v28('Q')) as public_code_kept_ok;
rollback;

\echo '205. v30b search_path ar pg_temp: guard_report_rate, guard_member_change, jaunās v30 un v30b funkcijas'
select count(*) = 0 as search_path_pg_temp_ok,
       coalesce(string_agg(proname, ', '), '') as missing
from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in ('guard_report_rate', 'guard_member_change', 'vaibo_can_demote_admin', 'vaibo_set_club_admin',
                  'vaibo_new_club_invite', 'vaibo_rotate_club_invite', 'vaibo_remove_club_member', 'vaibo_rename_club_tag')
  and not exists (select 1 from unnest(proconfig) c where c like 'search_path=%pg_temp%');

-- ============================================================
-- v31 (punkts 31): Compilo koda fragmenti (supabase/migrations/20261213090000_v31_compilo_snippets_core.sql un _rls.sql)
-- ============================================================
-- anna (2) īpašniece, janis (3) cits lietotājs, adrians (1) globālais administrators. pg_temp.v31_as liek auth.uid().
create or replace function pg_temp.v31_as(p_user text) returns void
language sql as $$
  select set_config('request.jwt.claim.sub', coalesce((select id::text from profiles where username = p_user), ''), true)
$$;

create or replace function pg_temp.v31_supabase() returns void
language plpgsql as $$
begin
  perform pg_temp.v22_supabase();
end $$;

\echo '206. v31 īpašnieks: izveido, lasa, maina, dzēš savu fragmentu; updated_at mainās, created_at paliek'
begin;
select pg_temp.v31_supabase();
\ir migrations/20261213090100_v31_compilo_snippets_rls.sql
create temp table r206 (label text, state text);
grant insert, select on r206 to anon, authenticated;
select pg_temp.v31_as('anna');
set local role authenticated;
insert into r206 values
  ('a_insert', pg_temp.v30_rows(format('insert into compilo_snippets (user_id, language, title, code) values (%L, %L, %L, %L)',
    '00000000-0000-0000-0000-000000000002', 'python', 'Sveiki', 'print("sveiki")')));
insert into r206 values ('b_select', (select count(*)::text from compilo_snippets));
insert into r206 values
  ('c_update', pg_temp.v30_rows($q$update compilo_snippets set title = 'Sveiki 2', is_shared = true, created_at = created_at where title = 'Sveiki'$q$));
reset role;
-- Laiku atpakaļ bez trigera (tas atjaunotu abus laikus), lai nākamais update parāda updated_at maiņu.
set local session_replication_role = replica;
update compilo_snippets set created_at = now() - interval '1 day', updated_at = now() - interval '1 day';
set local session_replication_role = origin;
select pg_temp.v31_as('anna');
set local role authenticated;
insert into r206 values ('d_update_again', pg_temp.v30_rows($q$update compilo_snippets set code = 'print(1)'$q$));
reset role;
select (select updated_at > created_at from compilo_snippets) as v31_times_ok \gset
select pg_temp.v31_as('anna');
set local role authenticated;
insert into r206 values ('e_delete', pg_temp.v30_rows('delete from compilo_snippets'));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r206;
select (select array_agg(state order by label) from r206) = array['1', '1', '42501', '1', '1'] as states_ok,
       :'v31_times_ok'::boolean as updated_at_moves_ok,
       not exists (select 1 from compilo_snippets) as deleted_ok;
rollback;

\echo '207. v31 svešs lietotājs nelasa, nemaina, nedzēš nekopīgotu fragmentu (0 rindu); globālais administrators lasa'
begin;
select pg_temp.v31_supabase();
\ir migrations/20261213090100_v31_compilo_snippets_rls.sql
insert into compilo_snippets (user_id, language, title, code) values ('00000000-0000-0000-0000-000000000002', 'c', 'Privāts', 'int main(){}');
create temp table r207 (label text, state text);
grant insert, select on r207 to anon, authenticated;
select pg_temp.v31_as('janis');
set local role authenticated;
insert into r207 values ('a_select', (select count(*)::text from compilo_snippets));
insert into r207 values ('b_update', pg_temp.v30_rows($q$update compilo_snippets set title = 'Nozagts'$q$));
insert into r207 values ('c_delete', pg_temp.v30_rows('delete from compilo_snippets'));
reset role;
select pg_temp.v31_as('adrians');
set local role authenticated;
insert into r207 values ('d_global_select', (select count(*)::text from compilo_snippets));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r207;
select (select array_agg(state order by label) from r207) = array['0', '0', '0', '1'] as states_ok,
       (select title from compilo_snippets) = 'Privāts' as unchanged_ok;
rollback;

\echo '208. v31 viesis (anon) lasa tikai kopīgoto fragmentu; ievietot nevar 42501'
begin;
select pg_temp.v31_supabase();
\ir migrations/20261213090100_v31_compilo_snippets_rls.sql
insert into compilo_snippets (user_id, language, title, code, is_shared) values
  ('00000000-0000-0000-0000-000000000002', 'javascript', 'Kopīgots', 'console.log(1)', true),
  ('00000000-0000-0000-0000-000000000002', 'javascript', 'Slēpts', 'console.log(2)', false);
create temp table r208 (label text, state text);
grant insert, select on r208 to anon, authenticated;
select pg_temp.v31_as(null);
set local role anon;
insert into r208 values ('a_anon_titles', (select string_agg(title, ',') from compilo_snippets));
insert into r208 values
  ('b_anon_insert', pg_temp.try_sql(format('insert into compilo_snippets (user_id, language, title, code) values (%L, %L, %L, %L)',
    '00000000-0000-0000-0000-000000000002', 'php', 'Viesis', '<?php echo 1;')));
reset role;
select pg_temp.v31_as('janis');
set local role authenticated;
insert into r208 values ('c_other_user_titles', (select string_agg(title, ',') from compilo_snippets));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r208;
select (select array_agg(state order by label) from r208) = array['Kopīgots', '42501', 'Kopīgots'] as states_ok;
rollback;

\echo '209. v31 limits: 200 fragmenti der, 201. P0001; citam lietotājam limits atsevišķs'
begin;
insert into compilo_snippets (user_id, language, title, code)
select '00000000-0000-0000-0000-000000000002', 'python', 'F' || g, 'pass' from generate_series(1, 200) g;
select pg_temp.try_msg($q$insert into compilo_snippets (user_id, language, title, code) values ('00000000-0000-0000-0000-000000000002', 'python', 'F201', 'pass')$q$)
       = 'P0001 Saglabāt var līdz 200 koda gabaliem. Vispirms izdzēs kādu.' as limit_201_ok,
       pg_temp.try_sql($q$insert into compilo_snippets (user_id, language, title, code) values ('00000000-0000-0000-0000-000000000003', 'python', 'F1', 'pass')$q$)
       = 'ok' as other_user_ok,
       (select count(*) from compilo_snippets where user_id = '00000000-0000-0000-0000-000000000002') = 200 as count_200_ok;
rollback;

\echo '210. v31 valoda un nosaukums: ruby, tukšs, ar malu atstarpēm, 81 zīme 23514; 6 valodas un 80 zīmes der'
begin;
create temp table r210 (label text, state text);
insert into r210 values
  ('a_ruby', pg_temp.try_sql($q$insert into compilo_snippets (user_id, language, title, code) values ('00000000-0000-0000-0000-000000000002', 'ruby', 'R', 'puts 1')$q$)),
  ('b_empty_title', pg_temp.try_sql($q$insert into compilo_snippets (user_id, language, title, code) values ('00000000-0000-0000-0000-000000000002', 'c', '', 'x')$q$)),
  ('c_padded_title', pg_temp.try_sql($q$insert into compilo_snippets (user_id, language, title, code) values ('00000000-0000-0000-0000-000000000002', 'c', ' x ', 'x')$q$)),
  ('d_title_81', pg_temp.try_sql(format('insert into compilo_snippets (user_id, language, title, code) values (%L, %L, %L, %L)',
    '00000000-0000-0000-0000-000000000002', 'c', repeat('ā', 81), 'x'))),
  ('e_title_80', pg_temp.try_sql(format('insert into compilo_snippets (user_id, language, title, code) values (%L, %L, %L, %L)',
    '00000000-0000-0000-0000-000000000002', 'c', repeat('ā', 80), 'x'))),
  ('f_update_to_ruby', pg_temp.try_sql($q$update compilo_snippets set language = 'ruby'$q$));
select string_agg(label || '=' || state, ' | ' order by label) as states from r210;
select (select array_agg(state order by label) from r210) = array['23514', '23514', '23514', '23514', 'ok', '23514'] as states_ok,
       (select count(*) from (values ('html'), ('javascript'), ('python'), ('php'), ('c'), ('cpp')) v(l)
         where pg_temp.try_sql(format('insert into compilo_snippets (user_id, language, title, code) values (%L, %L, %L, %L)',
           '00000000-0000-0000-0000-000000000002', l, l, 'x')) = 'ok') = 6 as six_languages_ok;
rollback;

\echo '211. v31 garumi: kods 100 000 der, 100 001 23514; stdin 10 000 der, 10 001 23514'
begin;
create temp table r211 (label text, state text);
insert into r211 values
  ('a_code_100000', pg_temp.try_sql(format('insert into compilo_snippets (user_id, language, title, code) values (%L, %L, %L, %L)',
    '00000000-0000-0000-0000-000000000002', 'cpp', 'A', repeat('x', 100000)))),
  ('b_code_100001', pg_temp.try_sql(format('insert into compilo_snippets (user_id, language, title, code) values (%L, %L, %L, %L)',
    '00000000-0000-0000-0000-000000000002', 'cpp', 'B', repeat('x', 100001)))),
  ('c_stdin_10000', pg_temp.try_sql(format('insert into compilo_snippets (user_id, language, title, code, stdin) values (%L, %L, %L, %L, %L)',
    '00000000-0000-0000-0000-000000000002', 'cpp', 'C', 'x', repeat('y', 10000)))),
  ('d_stdin_10001', pg_temp.try_sql(format('insert into compilo_snippets (user_id, language, title, code, stdin) values (%L, %L, %L, %L, %L)',
    '00000000-0000-0000-0000-000000000002', 'cpp', 'D', 'x', repeat('y', 10001)))),
  ('e_null_stdin', pg_temp.try_sql($q$insert into compilo_snippets (user_id, language, title, code, stdin) values ('00000000-0000-0000-0000-000000000002', 'cpp', 'E', 'x', null)$q$));
select string_agg(label || '=' || state, ' | ' order by label) as states from r211;
select (select array_agg(state order by label) from r211) = array['ok', '23514', 'ok', '23514', '23502'] as states_ok;
rollback;

\echo '212. v31 īpašnieks: user_id maiņa trigeris P0001, pārlūkā 42501; ievietot citam lietotājam vai is_demo 42501'
begin;
select pg_temp.v31_supabase();
\ir migrations/20261213090100_v31_compilo_snippets_rls.sql
insert into compilo_snippets (user_id, language, title, code) values ('00000000-0000-0000-0000-000000000002', 'php', 'Annas', '<?php');
create temp table r212 (label text, state text);
grant insert, select on r212 to anon, authenticated;
insert into r212 values
  ('a_owner_change_db', pg_temp.try_msg($q$update compilo_snippets set user_id = '00000000-0000-0000-0000-000000000003'$q$));
select pg_temp.v31_as('anna');
set local role authenticated;
insert into r212 values
  ('b_owner_change_rls', pg_temp.try_sql($q$update compilo_snippets set user_id = '00000000-0000-0000-0000-000000000003'$q$)),
  ('c_insert_for_other', pg_temp.try_sql($q$insert into compilo_snippets (user_id, language, title, code) values ('00000000-0000-0000-0000-000000000003', 'php', 'Jāņa', 'x')$q$)),
  ('d_insert_demo', pg_temp.try_sql($q$insert into compilo_snippets (user_id, language, title, code, is_demo) values ('00000000-0000-0000-0000-000000000002', 'php', 'Demo', 'x', true)$q$)),
  ('e_set_demo', pg_temp.try_sql($q$update compilo_snippets set is_demo = true$q$));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r212;
select (select array_agg(state order by label) from r212)
       = array['P0001 Fragmenta īpašnieku mainīt nevar.', '42501', '42501', '42501', '42501'] as states_ok,
       (select count(*) = 1 and bool_and(user_id = '00000000-0000-0000-0000-000000000002' and not is_demo) from compilo_snippets) as owner_kept_ok;
rollback;

\echo '213. v31 ziņot: par kopīgotu un savu fragmentu der; par svešu nekopīgotu un neesošu P0001; globālais par jebkuru'
begin;
insert into compilo_snippets (id, user_id, language, title, code, is_shared) values
  ('31000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000002', 'python', 'Kopīgots', 'x', true),
  ('31000000-0000-0000-0000-0000000000a2', '00000000-0000-0000-0000-000000000002', 'python', 'Privāts', 'x', false);
create temp table r213 (label text, state text);
insert into r213
select label, pg_temp.try_msg(format('insert into reports (reporter_id, target_type, target_id, reason) values (%L, %L, %L, %L)',
         reporter, 'compilo_snippet', target, 'v31 tests'))
from (values
  ('a_shared', '00000000-0000-0000-0000-000000000003', '31000000-0000-0000-0000-0000000000a1'),
  ('b_foreign_private', '00000000-0000-0000-0000-000000000004', '31000000-0000-0000-0000-0000000000a2'),
  ('c_own_private', '00000000-0000-0000-0000-000000000002', '31000000-0000-0000-0000-0000000000a2'),
  ('d_missing', '00000000-0000-0000-0000-000000000005', '31000000-0000-0000-0000-0000000000ff'),
  ('e_global_private', '00000000-0000-0000-0000-000000000001', '31000000-0000-0000-0000-0000000000a2')) v(label, reporter, target);
select string_agg(label || '=' || state, ' | ' order by label) as states from r213;
select (select array_agg(state order by label) from r213)
       = array['ok', 'P0001 Koda fragments nav atrasts.', 'ok', 'P0001 Koda fragments nav atrasts.', 'ok'] as states_ok;
rollback;

\echo '214. v31 RLS ieslēgts pēc rls faila, trigeru funkcijām search_path ar pg_temp'
begin;
select pg_temp.v31_supabase();
\ir migrations/20261213090100_v31_compilo_snippets_rls.sql
select relrowsecurity as compilo_rls_enabled_ok from pg_class where relname = 'compilo_snippets' and relnamespace = 'public'::regnamespace;
rollback;
select count(*) = 0 as search_path_pg_temp_ok
from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in ('guard_compilo_snippet_insert', 'guard_compilo_snippet_update', 'guard_report_target')
  and not exists (select 1 from unnest(proconfig) c where c like 'search_path=%pg_temp%');

-- ============================================================
-- v32: grupas bloķēšana, ielūguma kods, ziņojumu "Noņemt" (supabase/migrations/20261213100000_v32_club_bans_core.sql un _rls.sql)
-- ============================================================
-- v30 fikstūra: P privātā (dibinātājs ad, otrs kapteinis a2, biedri au un m2), Q publiskā (out). ga ir globālais.

\echo '215. v32 bloķēšana: biedrs, citas grupas kapteinis P0001; dibinātāju un globālo bloķēt nevar; kapteinis un globālais bloķē; pieteikums izdzēsts; 3 parametru izņemšana nebloķē'
begin;
select pg_temp.v30_fixture();
insert into club_members (club_id, user_id, role) values (pg_temp.v28('P'), pg_temp.v28('ga'), 'member'), (pg_temp.v28('P'), pg_temp.v28('out'), 'member');
insert into club_join_requests (club_id, user_id, status) values (pg_temp.v28('P'), pg_temp.v28('au'), 'pending');
create temp table r215 (label text, state text);
insert into r215 values ('a_member_caller', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L, true)', pg_temp.v28('au'), pg_temp.v28('P'), pg_temp.v30('m2'))));
insert into r215 values ('b_other_club_admin', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L, true)', pg_temp.v28('out'), pg_temp.v28('P'), pg_temp.v30('m2'))));
insert into r215 values ('c_founder', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L, true)', pg_temp.v30('a2'), pg_temp.v28('P'), pg_temp.v28('ad'))));
insert into r215 values ('d_global_admin_target', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L, true)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('ga'))));
insert into r215 values ('e_ban_member', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L, true)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('au'))));
insert into r215 values ('f_ban_again', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L, true)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('au'))));
insert into r215 values ('g_global_bans', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L, true)', pg_temp.v28('ga'), pg_temp.v28('P'), pg_temp.v30('m2'))));
insert into r215 values ('h_plain_remove', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('out'))));
select string_agg(label || '=' || state, ' | ' order by label) as states from r215;
select (select array_agg(state order by label) from r215)
       = array['P0001 Biedrus var izņemt tikai grupas kapteinis.', 'P0001 Biedrus var izņemt tikai grupas kapteinis.',
               'P0001 Grupas dibinātājam aizliegt ienākt nevar.', 'P0001 Globālajam administratoram aizliegt ienākt nevar.', 'ok',
               'P0001 Lietotājs nav grupas biedrs.', 'ok', 'ok'] as states_ok,
       (select array_agg(user_id::text || ':' || banned_by::text order by user_id) from club_bans where club_id = pg_temp.v28('P'))
         = array[pg_temp.v28('au') || ':' || pg_temp.v28('ad'), pg_temp.v30('m2') || ':' || pg_temp.v28('ga')] as bans_ok,
       not exists (select 1 from club_join_requests where club_id = pg_temp.v28('P') and user_id = pg_temp.v28('au')) as request_deleted_ok,
       exists (select 1 from club_members where club_id = pg_temp.v28('P') and user_id = pg_temp.v28('ga')) as global_kept_ok,
       not exists (select 1 from club_members where club_id = pg_temp.v28('P') and user_id = pg_temp.v28('out')) as out_removed_ok;
rollback;

\echo '216. v32 bloķētais netiek grupā: tiešs insert, rpc_join_club (publiskā, privātā, atkārtots pieteikums), rpc_join_by_invite, jauns pieteikums, rpc_handle_join_request P0001; pēc atbloķēšanas kods der'
begin;
select pg_temp.v30_fixture();
select pg_temp.v30_supabase();
-- v2 rpc burtiskas kopijas no 20261207100100_v2_rls.sql (viss v2 rls fails lokāli neielādējas, kā tests 201).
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
insert into club_members (club_id, user_id, role) values (pg_temp.v28('Q'), pg_temp.v30('m2'), 'member');
select vaibo_remove_club_member(pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('au'), true);
select vaibo_remove_club_member(pg_temp.v28('out'), pg_temp.v28('Q'), pg_temp.v30('m2'), true);
-- Vecs apstiprināts pieteikums: rpc_join_club to atvērtu no jauna (on conflict do update uz 'pending').
insert into club_join_requests (club_id, user_id, status) values (pg_temp.v28('P'), pg_temp.v28('au'), 'approved');
select invite_code as v32_p_code from clubs where id = pg_temp.v28('P') \gset
create temp table r216 (label text, state text);
select pg_temp.v30_as('au');
insert into r216 values ('a_direct_insert', pg_temp.try_msg(format('insert into club_members (club_id, user_id) values (%L, %L)', pg_temp.v28('P'), pg_temp.v28('au'))));
insert into r216 values ('b_invite_code', pg_temp.try_msg(format('select rpc_join_by_invite(%L)', :'v32_p_code')));
insert into r216 values ('c_private_rerequest', pg_temp.try_msg(format('select rpc_join_club(%L)', pg_temp.v28('P'))));
select pg_temp.v30_as('m2');
insert into r216 values ('d_public_join', pg_temp.try_msg(format('select rpc_join_club(%L)', pg_temp.v28('Q'))));
insert into r216 values ('e_direct_insert_public', pg_temp.try_msg(format('insert into club_members (club_id, user_id) values (%L, %L)', pg_temp.v28('Q'), pg_temp.v30('m2'))));
insert into r216 values ('f_new_request', pg_temp.try_msg(format('insert into club_join_requests (club_id, user_id) values (%L, %L)', pg_temp.v28('Q'), pg_temp.v30('m2'))));
-- Pieteikums pirms bloķēšanas, bloķēšana pēc tā (kā vienlaicīgs gadījums): apstiprināšana atsaka.
select pg_temp.v30_as('out');
select rpc_join_club(pg_temp.v28('P'));
insert into club_bans (club_id, user_id, banned_by) values (pg_temp.v28('P'), pg_temp.v28('out'), pg_temp.v28('ad'));
select pg_temp.v30_as('ad');
insert into r216 values ('g_approve_banned', pg_temp.try_msg(format('select rpc_handle_join_request(%L, %L, true)', pg_temp.v28('P'), pg_temp.v28('out'))));
insert into r216 values ('h_unban', pg_temp.try_msg(format('select vaibo_club_unban(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('au'))));
select pg_temp.v30_as('au');
insert into r216 values ('i_invite_after_unban', pg_temp.try_msg(format('select rpc_join_by_invite(%L)', :'v32_p_code')));
select set_config('request.jwt.claim.sub', '', true);
select string_agg(label || '=' || state, ' | ' order by label) as states from r216;
select (select array_agg(state order by label) from r216)
       = array['P0001 Šajā grupā tev ir aizliegts ienākt.', 'P0001 Šajā grupā tev ir aizliegts ienākt.',
               'P0001 Šajā grupā tev ir aizliegts ienākt.', 'P0001 Šajā grupā tev ir aizliegts ienākt.',
               'P0001 Šajā grupā tev ir aizliegts ienākt.', 'P0001 Šajā grupā tev ir aizliegts ienākt.',
               'P0001 Šim lietotājam šajā grupā ir aizliegts ienākt. Vispirms atļauj ienākt.', 'ok', 'ok'] as states_ok,
       not exists (select 1 from club_members where club_id = pg_temp.v28('Q') and user_id = pg_temp.v30('m2')) as public_blocked_ok,
       not exists (select 1 from club_members where club_id = pg_temp.v28('P') and user_id = pg_temp.v28('out')) as approve_blocked_ok,
       (select status from club_join_requests where club_id = pg_temp.v28('P') and user_id = pg_temp.v28('out')) = 'pending' as request_unchanged_ok,
       exists (select 1 from club_members where club_id = pg_temp.v28('P') and user_id = pg_temp.v28('au')) as rejoined_after_unban_ok;
rollback;

\echo '217. v32 atbloķēšana un saraksts: biedrs, citas grupas kapteinis, bloķētais pats P0001; kapteinis un globālais redz sarakstu; atbloķē kapteinis, otrreiz P0001'
begin;
select pg_temp.v30_fixture();
select vaibo_remove_club_member(pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('au'), true);
create temp table r217 (label text, state text);
insert into r217 values ('a_member_list', pg_temp.try_msg(format('select vaibo_club_bans(%L, %L)', pg_temp.v30('m2'), pg_temp.v28('P'))));
insert into r217 values ('b_other_admin_list', pg_temp.try_msg(format('select vaibo_club_bans(%L, %L)', pg_temp.v28('out'), pg_temp.v28('P'))));
insert into r217 values ('c_member_unban', pg_temp.try_msg(format('select vaibo_club_unban(%L, %L, %L)', pg_temp.v30('m2'), pg_temp.v28('P'), pg_temp.v28('au'))));
insert into r217 values ('d_self_unban', pg_temp.try_msg(format('select vaibo_club_unban(%L, %L, %L)', pg_temp.v28('au'), pg_temp.v28('P'), pg_temp.v28('au'))));
insert into r217 values ('e_captain_list', (select string_agg(username || '@' || (user_id = pg_temp.v28('au'))::text, ',') from vaibo_club_bans(pg_temp.v28('ad'), pg_temp.v28('P'))));
insert into r217 values ('f_global_list', (select count(*)::text from vaibo_club_bans(pg_temp.v28('ga'), pg_temp.v28('P'))));
insert into r217 values ('g_captain_unban', pg_temp.try_msg(format('select vaibo_club_unban(%L, %L, %L)', pg_temp.v30('a2'), pg_temp.v28('P'), pg_temp.v28('au'))));
insert into r217 values ('h_unban_again', pg_temp.try_msg(format('select vaibo_club_unban(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('au'))));
select string_agg(label || '=' || state, ' | ' order by label) as states from r217;
select (select array_agg(state order by label) from r217)
       = array['P0001 Aizliegumu sarakstu redz tikai grupas kapteinis.', 'P0001 Aizliegumu sarakstu redz tikai grupas kapteinis.',
               'P0001 Atļaut ienākt var tikai grupas kapteinis.', 'P0001 Atļaut ienākt var tikai grupas kapteinis.',
               'v28_autors@true', '1', 'ok', 'P0001 Šim lietotājam šajā grupā ienākt nav aizliegts.'] as states_ok,
       not exists (select 1 from club_bans) as no_bans_left_ok;
rollback;

\echo '218. v32 rls: biedrs rpc_club_invite un rpc_club_bans P0001, club_bans insert 42501, vaibo_club_invite 42501; kapteinis saņem kodu, izņem ar 2 un 3 parametriem, redz 1 bloķēto; svešais redz 0; viesis 42501'
begin;
select pg_temp.v30_fixture();
select pg_temp.v30_supabase();
\ir migrations/20261213100100_v32_club_bans_rls.sql
create temp table r218 (label text, state text);
grant insert, select on r218 to anon, authenticated;
select pg_temp.v30_as('au');
set local role authenticated;
insert into r218 values ('a_member_invite', pg_temp.try_msg(format('select rpc_club_invite(%L)', pg_temp.v28('P'))));
insert into r218 values ('b_member_core_invite', pg_temp.try_sql(format('select vaibo_club_invite(%L, %L)', pg_temp.v28('au'), pg_temp.v28('P'))));
insert into r218 values ('c_member_bans', pg_temp.try_msg(format('select rpc_club_bans(%L)', pg_temp.v28('P'))));
insert into r218 values ('d_direct_ban_insert', pg_temp.try_sql(format('insert into club_bans (club_id, user_id) values (%L, %L)', pg_temp.v28('P'), pg_temp.v30('m2'))));
reset role;
select pg_temp.v30_as('ad');
set local role authenticated;
select rpc_club_invite(pg_temp.v28('P')) as v32_rpc_code \gset
reset role;
-- Kods pirms izņemšanas: izņemšana privātā grupā to nomaina (v30b).
select (:'v32_rpc_code' = invite_code)::text as v32_code_match from clubs where id = pg_temp.v28('P') \gset
set local role authenticated;
insert into r218 values ('e_remove_two_args', pg_temp.try_msg(format('select rpc_remove_club_member(%L, %L)', pg_temp.v28('P'), pg_temp.v30('m2'))));
insert into r218 values ('f_remove_ban', pg_temp.try_msg(format('select rpc_remove_club_member(%L, %L, true)', pg_temp.v28('P'), pg_temp.v28('au'))));
insert into r218 values ('g_captain_reads_table', (select count(*)::text from club_bans));
insert into r218 values ('h_captain_rpc_bans', (select string_agg(username, ',') from rpc_club_bans(pg_temp.v28('P'))));
reset role;
select pg_temp.v30_as('out');
set local role authenticated;
insert into r218 values ('i_out_reads_table', (select count(*)::text from club_bans));
reset role;
select pg_temp.v30_as('au');
set local role authenticated;
insert into r218 values ('j_banned_unban_self', pg_temp.try_msg(format('select rpc_club_unban(%L, %L)', pg_temp.v28('P'), pg_temp.v28('au'))));
reset role;
select pg_temp.v30_as('ga');
set local role authenticated;
insert into r218 values ('k_global_invite', pg_temp.try_msg(format('select rpc_club_invite(%L)', pg_temp.v28('Q'))));
reset role;
set local role anon;
insert into r218 values ('l_anon_invite', pg_temp.try_sql(format('select rpc_club_invite(%L)', pg_temp.v28('P'))));
insert into r218 values ('m_anon_table', pg_temp.try_sql('select count(*) from club_bans'));
reset role;
select set_config('request.jwt.claim.sub', '', true);
select string_agg(label || '=' || state, ' | ' order by label) as states from r218;
select (select array_agg(state order by label) from r218)
       = array['P0001 Ielūguma kodu redz tikai grupas kapteinis.', '42501', 'P0001 Aizliegumu sarakstu redz tikai grupas kapteinis.', '42501',
               'ok', 'ok', '1', 'v28_autors', '0', 'P0001 Atļaut ienākt var tikai grupas kapteinis.', 'ok', '42501', '42501'] as states_ok,
       (:'v32_code_match')::boolean as captain_code_ok,
       (select relrowsecurity from pg_class where oid = 'public.club_bans'::regclass) as rls_enabled_ok,
       not exists (select 1 from club_bans where user_id = pg_temp.v30('m2')) as two_args_no_ban_ok,
       (select count(*) from pg_proc where proname = 'rpc_remove_club_member' and pronamespace = 'public'::regnamespace) = 1 as one_signature_ok;
rollback;

\echo '219. v32 moderate_report remove: birka izdzēsta, vienīgā birka P0001 un paliek; Compilo fragments izdzēsts, aizvērti 2 ziņojumi; ne-globālais P0001'
begin;
select pg_temp.v28_fixture();
select vaibo_create_club_tag(pg_temp.v28('ad'), pg_temp.v28('P'), 'v32-otra', 'Otrā') as v32_tag2 \gset
select id as v32_tag1 from club_tags where club_id = pg_temp.v28('P') and id <> :'v32_tag2' \gset
insert into compilo_snippets (id, user_id, language, title, code, is_shared) values
  ('32000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000000002', 'python', 'Ziņots', 'x', true);
insert into reports (id, reporter_id, target_type, target_id, reason) values
  ('32000000-0000-0000-0000-0000000000b1', pg_temp.v28('au'), 'club_tag', :'v32_tag2', 'v32'),
  ('32000000-0000-0000-0000-0000000000b2', pg_temp.v28('au'), 'club_tag', :'v32_tag1', 'v32'),
  ('32000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-000000000003', 'compilo_snippet', '32000000-0000-0000-0000-0000000000a1', 'v32'),
  ('32000000-0000-0000-0000-0000000000b4', '00000000-0000-0000-0000-000000000004', 'compilo_snippet', '32000000-0000-0000-0000-0000000000a1', 'v32');
create temp table r219 (label text, state text);
insert into r219 values ('a_tag_remove', (select (j->>'target_removed') || '/' || (j->>'status')
  from moderate_report('32000000-0000-0000-0000-0000000000b1', pg_temp.v28('ga'), 'remove') j));
insert into r219 values ('b_last_tag', pg_temp.try_msg($q$select moderate_report('32000000-0000-0000-0000-0000000000b2', '00000000-0000-0000-0000-000000000001', 'remove')$q$));
insert into r219 values ('c_snippet_remove', (select (j->>'target_removed') || '/' || (j->>'reports_closed')
  from moderate_report('32000000-0000-0000-0000-0000000000b3', pg_temp.v28('ga'), 'remove') j));
insert into r219 values ('d_not_global', pg_temp.try_msg(format('select moderate_report(%L, %L, %L)', '32000000-0000-0000-0000-0000000000b2', pg_temp.v28('ad'), 'remove')));
select string_agg(label || '=' || state, ' | ' order by label) as states from r219;
select (select array_agg(state order by label) from r219)
       = array['true/resolved', 'P0001 Šī ir grupas vienīgā birka, to dzēst nevar. Pārdēvē to vai noraidi ziņojumu.', 'true/2',
               'P0001 Ziņojumus izskata tikai globālais administrators.'] as states_ok,
       not exists (select 1 from club_tags where id = :'v32_tag2') as tag_deleted_ok,
       exists (select 1 from club_tags where id = :'v32_tag1') as last_tag_kept_ok,
       (select status from reports where id = '32000000-0000-0000-0000-0000000000b2') = 'open' as last_tag_report_open_ok,
       not exists (select 1 from compilo_snippets where id = '32000000-0000-0000-0000-0000000000a1') as snippet_deleted_ok,
       (select count(*) from reports where target_type = 'compilo_snippet' and status = 'resolved') = 2 as snippet_reports_closed_ok;
rollback;

\echo '220. v32 Compilo limita teksts "koda gabaliem"; jaunajām funkcijām search_path ar pg_temp; trigeri uz club_members un club_join_requests'
begin;
insert into compilo_snippets (user_id, language, title, code)
select '00000000-0000-0000-0000-000000000002', 'python', 'G' || g, 'pass' from generate_series(1, 200) g;
select pg_temp.try_msg($q$insert into compilo_snippets (user_id, language, title, code) values ('00000000-0000-0000-0000-000000000002', 'python', 'G201', 'pass')$q$)
       = 'P0001 Saglabāt var līdz 200 koda gabaliem. Vispirms izdzēs kādu.' as limit_text_ok;
rollback;
select count(*) = 0 as search_path_pg_temp_ok,
       coalesce(string_agg(proname, ', '), '') as missing
from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in ('vaibo_can_manage_members', 'vaibo_assert_not_banned', 'guard_club_ban_member', 'guard_club_ban_request',
                  'vaibo_remove_club_member', 'vaibo_club_unban', 'vaibo_club_bans', 'vaibo_club_invite', 'moderate_report',
                  'guard_compilo_snippet_insert')
  and not exists (select 1 from unnest(proconfig) c where c like 'search_path=%pg_temp%');
select count(*) = 2 as ban_triggers_ok from pg_trigger
where tgname in ('club_members_ban_guard', 'club_join_requests_ban_guard') and not tgisinternal;

\echo '221. v33 ātruma indeksi: 5 indeksi ārējām atslēgām, ko lieto lietotnes vaicājumi'
select count(*) = 5 as perf_indexes_ok,
       coalesce(string_agg(indexname, ', '), '') as found
from pg_indexes
where schemaname = 'public'
  and indexname in ('club_members_user_joined', 'comments_post_created', 'events_club_starts', 'xp_events_user', 'registrations_user_created');

-- ============================================================
-- v34: aizlieguma teksti, klases skolotājs, tiesības pirms esamības, aizliegums ne-biedram
-- (supabase/migrations/20261213160000_v34_club_ban_texts_core.sql un _rls.sql)
-- ============================================================
-- v30 fikstūra: P privātā (dibinātājs ad, otrs kapteinis a2, biedri au un m2), Q publiskā (out). ga ir globālais.
-- K: klase, skolotājs out (dibinātājs), skolēni au un m2.
create or replace function pg_temp.v34_class() returns uuid
language sql as $$
  insert into clubs (id, slug, name, kind, created_by)
  values ('34000000-0000-0000-0000-0000000000c1', 'v34-klase', 'V34 klase', 'class', pg_temp.v28('out'));
  insert into club_members (club_id, user_id, role) values
    ('34000000-0000-0000-0000-0000000000c1', pg_temp.v28('au'), 'member'),
    ('34000000-0000-0000-0000-0000000000c1', pg_temp.v30('m2'), 'member');
  select '34000000-0000-0000-0000-0000000000c1'::uuid
$$;

\echo '222. v34 teksti grupā: biedrs izņemt, atļaut ienākt, sarakstu, kodu, aizliegt P0001 ar "grupas kapteinis"; dibinātājs, globālais, kapteinis, ne-aizliegtais; cits ievieto aizliegto; aizliegtais pats bez lomas vārda'
begin;
select pg_temp.v30_fixture();
select vaibo_remove_club_member(pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v30('m2'), true);
create temp table r222 (label text, state text);
insert into r222 values ('a_member_remove', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L, true)', pg_temp.v28('au'), pg_temp.v28('P'), pg_temp.v30('a2'))));
insert into r222 values ('b_member_unban', pg_temp.try_msg(format('select vaibo_club_unban(%L, %L, %L)', pg_temp.v28('au'), pg_temp.v28('P'), pg_temp.v30('m2'))));
insert into r222 values ('c_member_list', pg_temp.try_msg(format('select vaibo_club_bans(%L, %L)', pg_temp.v28('au'), pg_temp.v28('P'))));
insert into r222 values ('d_member_invite', pg_temp.try_msg(format('select vaibo_club_invite(%L, %L)', pg_temp.v28('au'), pg_temp.v28('P'))));
insert into r222 values ('e_member_ban', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('au'), pg_temp.v28('P'), pg_temp.v28('out'))));
insert into r222 values ('f_founder', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L, true)', pg_temp.v30('a2'), pg_temp.v28('P'), pg_temp.v28('ad'))));
insert into r222 values ('g_global', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('ga'))));
insert into r222 values ('h_captain_target', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v30('a2'))));
insert into r222 values ('i_unban_not_banned', pg_temp.try_msg(format('select vaibo_club_unban(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('au'))));
insert into r222 values ('j_other_inserts_banned', pg_temp.try_msg(format('insert into club_members (club_id, user_id) values (%L, %L)', pg_temp.v28('P'), pg_temp.v30('m2'))));
select pg_temp.v30_as('m2');
insert into r222 values ('k_banned_self', pg_temp.try_msg(format('insert into club_join_requests (club_id, user_id) values (%L, %L)', pg_temp.v28('P'), pg_temp.v30('m2'))));
select set_config('request.jwt.claim.sub', '', true);
select string_agg(label || '=' || state, ' | ' order by label) as states from r222;
select (select array_agg(state order by label) from r222)
       = array['P0001 Biedrus var izņemt tikai grupas kapteinis.', 'P0001 Atļaut ienākt var tikai grupas kapteinis.',
               'P0001 Aizliegumu sarakstu redz tikai grupas kapteinis.', 'P0001 Ielūguma kodu redz tikai grupas kapteinis.',
               'P0001 Aizliegt ienākt var tikai grupas kapteinis.', 'P0001 Grupas dibinātājam aizliegt ienākt nevar.',
               'P0001 Globālajam administratoram aizliegt ienākt nevar.', 'P0001 Vispirms noņem kapteiņa lomu.',
               'P0001 Šim lietotājam šajā grupā ienākt nav aizliegts.',
               'P0001 Šim lietotājam šajā grupā ir aizliegts ienākt. Vispirms atļauj ienākt.',
               'P0001 Šajā grupā tev ir aizliegts ienākt.'] as states_ok,
       not exists (select 1 from club_bans where club_id = pg_temp.v28('P') and user_id = pg_temp.v28('out')) as member_ban_refused_ok;
rollback;

\echo '223. v34 klase: skolēns saņem "tikai skolotājs" visās 5 funkcijās; otrs skolotājs "noņem skolotāja lomu"; aizliegtais skolēns bez lomas vārda; svešais un aizliegts svešinieks nesaņem "skolotājs"'
begin;
select pg_temp.v30_fixture();
select pg_temp.v34_class() as v34_k \gset
insert into club_members (club_id, user_id, role) values (:'v34_k', pg_temp.v30('a2'), 'admin');
select vaibo_club_ban(pg_temp.v28('out'), :'v34_k', pg_temp.v30('m2'));
-- Aizliegts svešinieks: ad nekad nav bijis klases biedrs.
select vaibo_club_ban(pg_temp.v28('out'), :'v34_k', pg_temp.v28('ad'));
create temp table r223 (label text, state text);
insert into r223 values ('a_student_remove', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L, false)', pg_temp.v28('au'), :'v34_k', pg_temp.v30('a2'))));
insert into r223 values ('b_student_unban', pg_temp.try_msg(format('select vaibo_club_unban(%L, %L, %L)', pg_temp.v28('au'), :'v34_k', pg_temp.v30('m2'))));
insert into r223 values ('c_student_list', pg_temp.try_msg(format('select vaibo_club_bans(%L, %L)', pg_temp.v28('au'), :'v34_k')));
insert into r223 values ('d_student_invite', pg_temp.try_msg(format('select vaibo_club_invite(%L, %L)', pg_temp.v28('au'), :'v34_k')));
insert into r223 values ('e_student_ban', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('au'), :'v34_k', pg_temp.v28('ad'))));
insert into r223 values ('f_teacher_target', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('out'), :'v34_k', pg_temp.v30('a2'))));
insert into r223 values ('g_teacher_target_remove', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L, true)', pg_temp.v28('out'), :'v34_k', pg_temp.v30('a2'))));
insert into r223 values ('h_stranger', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('ad'), :'v34_k', pg_temp.v28('au'))));
select pg_temp.v30_as('m2');
insert into r223 values ('i_banned_student_self', pg_temp.try_msg(format('insert into club_members (club_id, user_id) values (%L, %L)', :'v34_k', pg_temp.v30('m2'))));
select pg_temp.v30_as('ad');
insert into r223 values ('j_banned_stranger_request', pg_temp.try_msg(format('insert into club_join_requests (club_id, user_id) values (%L, %L)', :'v34_k', pg_temp.v28('ad'))));
select set_config('request.jwt.claim.sub', '', true);
insert into r223 values ('k_banned_stranger_unban', pg_temp.try_msg(format('select vaibo_club_unban(%L, %L, %L)', pg_temp.v28('ad'), :'v34_k', pg_temp.v28('ad'))));
insert into r223 values ('l_banned_stranger_list', pg_temp.try_msg(format('select vaibo_club_bans(%L, %L)', pg_temp.v28('ad'), :'v34_k')));
select string_agg(label || '=' || state, ' | ' order by label) as states from r223;
select (select array_agg(state order by label) from r223)
       = array['P0001 Biedrus var izņemt tikai skolotājs.', 'P0001 Atļaut ienākt var tikai skolotājs.',
               'P0001 Aizliegumu sarakstu redz tikai skolotājs.', 'P0001 Ielūguma kodu redz tikai skolotājs.',
               'P0001 Aizliegt ienākt var tikai skolotājs.', 'P0001 Vispirms noņem skolotāja lomu.',
               'P0001 Vispirms noņem skolotāja lomu.', 'P0001 Aizliegt ienākt var tikai grupas kapteinis.',
               'P0001 Šajā grupā tev ir aizliegts ienākt.', 'P0001 Šajā grupā tev ir aizliegts ienākt.',
               'P0001 Atļaut ienākt var tikai grupas kapteinis.', 'P0001 Aizliegumu sarakstu redz tikai grupas kapteinis.'] as states_ok,
       not exists (select 1 from r223 where label in ('h_stranger', 'j_banned_stranger_request', 'k_banned_stranger_unban', 'l_banned_stranger_list')
                     and state like '%skolotāj%') as stranger_no_teacher_word_ok,
       not exists (select 1 from club_members where club_id = :'v34_k' and user_id = pg_temp.v30('m2')) as student_removed_ok;
rollback;

\echo '224. v34 neesoša grupa: ne-kapteinis saņem tiesību kļūdu 5 funkcijās (kā esošai svešai grupai); globālais "Grupa nav atrasta."; bez lietotāja "Vispirms ienāc."'
begin;
select pg_temp.v30_fixture();
select gen_random_uuid() as v34_none \gset
create temp table r224 (label text, state text);
insert into r224 values ('a_remove', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L, true)', pg_temp.v28('ad'), :'v34_none', pg_temp.v28('au'))));
insert into r224 values ('b_unban', pg_temp.try_msg(format('select vaibo_club_unban(%L, %L, %L)', pg_temp.v28('ad'), :'v34_none', pg_temp.v28('au'))));
insert into r224 values ('c_list', pg_temp.try_msg(format('select vaibo_club_bans(%L, %L)', pg_temp.v28('ad'), :'v34_none')));
insert into r224 values ('d_invite', pg_temp.try_msg(format('select vaibo_club_invite(%L, %L)', pg_temp.v28('ad'), :'v34_none')));
insert into r224 values ('e_ban', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('ad'), :'v34_none', pg_temp.v28('au'))));
insert into r224 values ('f_existing_foreign_ban', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('Q'), pg_temp.v28('au'))));
insert into r224 values ('g_global_remove', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L, true)', pg_temp.v28('ga'), :'v34_none', pg_temp.v28('au'))));
insert into r224 values ('h_global_unban', pg_temp.try_msg(format('select vaibo_club_unban(%L, %L, %L)', pg_temp.v28('ga'), :'v34_none', pg_temp.v28('au'))));
insert into r224 values ('i_global_list', pg_temp.try_msg(format('select vaibo_club_bans(%L, %L)', pg_temp.v28('ga'), :'v34_none')));
insert into r224 values ('j_global_invite', pg_temp.try_msg(format('select vaibo_club_invite(%L, %L)', pg_temp.v28('ga'), :'v34_none')));
insert into r224 values ('k_global_ban', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('ga'), :'v34_none', pg_temp.v28('au'))));
insert into r224 values ('l_no_user_ban', pg_temp.try_msg(format('select vaibo_club_ban(null, %L, %L)', pg_temp.v28('P'), pg_temp.v28('au'))));
select string_agg(label || '=' || state, ' | ' order by label) as states from r224;
select (select array_agg(state order by label) from r224)
       = array['P0001 Biedrus var izņemt tikai grupas kapteinis.', 'P0001 Atļaut ienākt var tikai grupas kapteinis.',
               'P0001 Aizliegumu sarakstu redz tikai grupas kapteinis.', 'P0001 Ielūguma kodu redz tikai grupas kapteinis.',
               'P0001 Aizliegt ienākt var tikai grupas kapteinis.', 'P0001 Aizliegt ienākt var tikai grupas kapteinis.',
               'P0001 Grupa nav atrasta.', 'P0001 Grupa nav atrasta.', 'P0001 Grupa nav atrasta.', 'P0001 Grupa nav atrasta.',
               'P0001 Grupa nav atrasta.', 'P0001 Vispirms ienāc.'] as states_ok;
rollback;

\echo '225. v34 aizliegums ne-biedram: pieteikums izdzēsts, rinda ar banned_by; atkārtoti der; vairs nevar pieteikties un pievienoties; galvenā grupa, neesošs profils P0001; atļauj ienākt, tad var pieteikties'
begin;
select pg_temp.v30_fixture();
select pg_temp.v30_as('out');
insert into club_join_requests (club_id, user_id) values (pg_temp.v28('P'), pg_temp.v28('out'));
select set_config('request.jwt.claim.sub', '', true);
create temp table r225 (label text, state text);
insert into r225 values ('a_ban_non_member', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('out'))));
insert into r225 values ('b_ban_again', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v30('a2'), pg_temp.v28('P'), pg_temp.v28('out'))));
insert into r225 values ('c_request_gone', (select count(*)::text from club_join_requests where club_id = pg_temp.v28('P') and user_id = pg_temp.v28('out')));
insert into r225 values ('d_ban_row', (select (banned_by = pg_temp.v28('ad'))::text from club_bans where club_id = pg_temp.v28('P') and user_id = pg_temp.v28('out')));
select pg_temp.v30_as('out');
insert into r225 values ('e_new_request', pg_temp.try_msg(format('insert into club_join_requests (club_id, user_id) values (%L, %L)', pg_temp.v28('P'), pg_temp.v28('out'))));
insert into r225 values ('f_direct_join', pg_temp.try_msg(format('insert into club_members (club_id, user_id) values (%L, %L)', pg_temp.v28('P'), pg_temp.v28('out'))));
select set_config('request.jwt.claim.sub', '', true);
insert into r225 values ('g_main_club', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('ga'), pg_temp.v28_main(), pg_temp.v28('out'))));
insert into r225 values ('h_unknown_profile', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, gen_random_uuid())', pg_temp.v28('ad'), pg_temp.v28('P'))));
insert into r225 values ('i_unban', pg_temp.try_msg(format('select vaibo_club_unban(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('out'))));
select pg_temp.v30_as('out');
insert into r225 values ('j_request_after_unban', pg_temp.try_msg(format('insert into club_join_requests (club_id, user_id) values (%L, %L)', pg_temp.v28('P'), pg_temp.v28('out'))));
select set_config('request.jwt.claim.sub', '', true);
select string_agg(label || '=' || state, ' | ' order by label) as states from r225;
select (select array_agg(state order by label) from r225)
       = array['ok', 'ok', '0', 'true', 'P0001 Šajā grupā tev ir aizliegts ienākt.', 'P0001 Šajā grupā tev ir aizliegts ienākt.',
               'P0001 Galvenajā grupā aizliegt ienākt nevar.', 'P0001 Lietotājs nav atrasts.', 'ok', 'ok'] as states_ok;
rollback;

\echo '226. v34 aizliegums: sevi, dibinātāju, globālo P0001; citas grupas kapteinis P0001; biedrs tiek izņemts, privātās grupas kods nomainīts; globālais aizliedz ne-biedram'
begin;
select pg_temp.v30_fixture();
select invite_code as v34_code_before from clubs where id = pg_temp.v28('P') \gset
create temp table r226 (label text, state text);
insert into r226 values ('a_self', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('ad'))));
insert into r226 values ('b_founder', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v30('a2'), pg_temp.v28('P'), pg_temp.v28('ad'))));
insert into r226 values ('c_global_target', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v30('a2'), pg_temp.v28('P'), pg_temp.v28('ga'))));
insert into r226 values ('d_other_captain', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('out'), pg_temp.v28('P'), pg_temp.v28('au'))));
insert into r226 values ('e_global_self', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('ga'), pg_temp.v28('P'), pg_temp.v28('ga'))));
insert into r226 values ('f_ban_member', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v30('a2'), pg_temp.v28('P'), pg_temp.v28('au'))));
insert into r226 values ('g_global_bans_outsider', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('ga'), pg_temp.v28('Q'), pg_temp.v30('m2'))));
select string_agg(label || '=' || state, ' | ' order by label) as states from r226;
select (select array_agg(state order by label) from r226)
       = array['P0001 Sev aizliegt ienākt nevar.', 'P0001 Grupas dibinātājam aizliegt ienākt nevar.',
               'P0001 Globālajam administratoram aizliegt ienākt nevar.', 'P0001 Aizliegt ienākt var tikai grupas kapteinis.',
               'P0001 Sev aizliegt ienākt nevar.', 'ok', 'ok'] as states_ok,
       not exists (select 1 from club_members where club_id = pg_temp.v28('P') and user_id = pg_temp.v28('au')) as member_removed_ok,
       exists (select 1 from club_bans where club_id = pg_temp.v28('P') and user_id = pg_temp.v28('au') and banned_by = pg_temp.v30('a2')) as member_banned_ok,
       (select invite_code <> :'v34_code_before' from clubs where id = pg_temp.v28('P')) as code_rotated_ok,
       exists (select 1 from club_bans where club_id = pg_temp.v28('Q') and user_id = pg_temp.v30('m2')) as global_ban_ok,
       exists (select 1 from club_members where club_id = pg_temp.v28('P') and user_id = pg_temp.v28('ad')) as founder_kept_ok;
rollback;

\echo '227. v34 limits: 30 aizliegumi minūtē der, 31. P0001 (arī pēc atļaušanas ienākt un ar izņemšanu); cits kapteinis nav ierobežots'
begin;
select pg_temp.v30_fixture();
insert into profiles (id, username)
select ('34000000-0000-0000-0000-' || lpad(g::text, 12, '0'))::uuid, 'v34_n' || g from generate_series(1, 31) g;
create temp table r227 (label text, state text);
insert into r227
select 'a_first_30', string_agg(distinct pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'),
         ('34000000-0000-0000-0000-' || lpad(g::text, 12, '0'))::uuid)), ',')
from generate_series(1, 30) g;
select vaibo_club_unban(pg_temp.v28('ad'), pg_temp.v28('P'), '34000000-0000-0000-0000-000000000001');
insert into r227 values ('b_31st', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), '34000000-0000-0000-0000-000000000031')));
insert into r227 values ('c_reban_after_unban', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), '34000000-0000-0000-0000-000000000001')));
insert into r227 values ('d_remove_with_ban', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L, true)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v28('au'))));
insert into r227 values ('e_plain_remove', pg_temp.try_msg(format('select vaibo_remove_club_member(%L, %L, %L, false)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v30('m2'))));
insert into r227 values ('f_other_captain', pg_temp.try_msg(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v30('a2'), pg_temp.v28('P'), '34000000-0000-0000-0000-000000000031')));
select string_agg(label || '=' || state, ' | ' order by label) as states from r227;
select (select array_agg(state order by label) from r227)
       = array['ok', 'P0001 Pārāk ātri. Pagaidi minūti.', 'P0001 Pārāk ātri. Pagaidi minūti.', 'P0001 Pārāk ātri. Pagaidi minūti.', 'ok', 'ok'] as states_ok,
       (select count(*) from menu_action_log where user_id = pg_temp.v28('ad') and kind = 'club_ban') = 30 as log_counts_ok,
       exists (select 1 from club_members where club_id = pg_temp.v28('P') and user_id = pg_temp.v28('au')) as limited_member_kept_ok;
rollback;

\echo '228. v34 rls: kapteinis rpc_club_ban der; biedrs P0001; vaibo_club_ban un vaibo_club_leader_word authenticated 42501; viesis rpc_club_ban 42501; jaunajām funkcijām search_path ar pg_temp'
begin;
select pg_temp.v30_fixture();
select pg_temp.v30_supabase();
\ir migrations/20261213100100_v32_club_bans_rls.sql
\ir migrations/20261213160100_v34_club_ban_texts_rls.sql
create temp table r228 (label text, state text);
grant insert, select on r228 to anon, authenticated;
select pg_temp.v30_as('ad');
set local role authenticated;
insert into r228 values ('a_captain_rpc', pg_temp.try_msg(format('select rpc_club_ban(%L, %L)', pg_temp.v28('P'), pg_temp.v28('out'))));
insert into r228 values ('b_core_fn', pg_temp.try_sql(format('select vaibo_club_ban(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), pg_temp.v30('m2'))));
insert into r228 values ('c_word_fn', pg_temp.try_sql(format('select vaibo_club_leader_word(%L, %L, %L)', pg_temp.v28('ad'), pg_temp.v28('P'), 'only')));
reset role;
select pg_temp.v30_as('au');
set local role authenticated;
insert into r228 values ('d_member_rpc', pg_temp.try_msg(format('select rpc_club_ban(%L, %L)', pg_temp.v28('P'), pg_temp.v30('m2'))));
insert into r228 values ('e_member_unknown_club', pg_temp.try_msg(format('select rpc_club_ban(gen_random_uuid(), %L)', pg_temp.v30('m2'))));
reset role;
select set_config('request.jwt.claim.sub', '', true);
set local role anon;
insert into r228 values ('f_anon_rpc', pg_temp.try_sql(format('select rpc_club_ban(%L, %L)', pg_temp.v28('P'), pg_temp.v30('m2'))));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r228;
select (select array_agg(state order by label) from r228)
       = array['ok', '42501', '42501', 'P0001 Aizliegt ienākt var tikai grupas kapteinis.',
               'P0001 Aizliegt ienākt var tikai grupas kapteinis.', '42501'] as states_ok,
       exists (select 1 from club_bans where club_id = pg_temp.v28('P') and user_id = pg_temp.v28('out')) as rpc_ban_ok,
       not exists (select 1 from club_bans where user_id = pg_temp.v30('m2')) as m2_not_banned_ok;
rollback;
select count(*) = 0 as search_path_pg_temp_ok,
       coalesce(string_agg(proname, ', '), '') as missing
from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in ('vaibo_club_leader_word', 'vaibo_club_ban_rate_check', 'vaibo_club_ban')
  and not exists (select 1 from unnest(proconfig) c where c like 'search_path=%pg_temp%');

\echo '229. v35 record_payment: pirmais maksājums klients A; otrs ar B nomaina uz B; NULL klients atstāj B; dubults stripe_id neko nemaina; tiesības pēc create or replace tikai service_role; search_path ar pg_temp'
begin;
insert into profiles (id, username) values ('35000000-0000-0000-0000-000000000001', 'v35_buyer');
create temp table r229 (label text, customer text, sub text, payments bigint, period_end timestamptz);
create function pg_temp.v35_snap(p_label text) returns void language sql as $$
  insert into r229
  select p_label, s.stripe_customer_id, s.stripe_subscription_id,
         (select count(*) from payments where user_id = '35000000-0000-0000-0000-000000000001'), s.current_period_end
  from subscriptions s where s.user_id = '35000000-0000-0000-0000-000000000001'
$$;
select record_payment('35000000-0000-0000-0000-000000000001', 'pi_v35_1', 399, 'cus_v35_A', 'sub_v35_1', '2030-01-01');
select pg_temp.v35_snap('a_first');
select record_payment('35000000-0000-0000-0000-000000000001', 'pi_v35_2', 399, 'cus_v35_B', 'sub_v35_2', '2030-02-01');
select pg_temp.v35_snap('b_new_customer');
select record_payment('35000000-0000-0000-0000-000000000001', 'pi_v35_3', 399, null, 'sub_v35_2', '2030-03-01');
select pg_temp.v35_snap('c_null_customer');
select record_payment('35000000-0000-0000-0000-000000000001', 'pi_v35_3', 399, null, 'sub_v35_2', '2030-03-01');
select pg_temp.v35_snap('d_duplicate');
select string_agg(label || '=' || customer || '/' || sub || '/' || payments, ' | ' order by label) as states from r229;
select (select array_agg(customer order by label) from r229) = array['cus_v35_A', 'cus_v35_B', 'cus_v35_B', 'cus_v35_B'] as customers_ok,
       (select array_agg(payments order by label) from r229) = array[1, 2, 3, 3]::bigint[] as payments_ok,
       (select row(customer, sub, payments, period_end) from r229 where label = 'c_null_customer')
         = (select row(customer, sub, payments, period_end) from r229 where label = 'd_duplicate') as duplicate_unchanged_ok;
rollback;
begin;
revoke execute on function record_payment(uuid, text, integer, text, text, timestamptz) from public, anon, authenticated;
grant execute on function record_payment(uuid, text, integer, text, text, timestamptz) to service_role;
\ir migrations/20261213190000_v35_payment_customer_core.sql
select has_function_privilege('service_role', 'record_payment(uuid, text, integer, text, text, timestamptz)', 'execute')
   and not has_function_privilege('anon', 'record_payment(uuid, text, integer, text, text, timestamptz)', 'execute')
   and not has_function_privilege('authenticated', 'record_payment(uuid, text, integer, text, text, timestamptz)', 'execute') as grants_kept_ok,
       exists (select 1 from pg_proc, unnest(proconfig) c
               where oid = 'record_payment(uuid, text, integer, text, text, timestamptz)'::regprocedure
                 and c like 'search_path=%pg_temp%') as search_path_pg_temp_ok;
rollback;

\echo '230. v36 compilo_snippets.language: sql der; ruby nē (23514); vecās valodas der'
begin;
create temp table r230 (label text, state text);
insert into r230 values
  ('a_sql', pg_temp.v30_rows(format('insert into compilo_snippets (user_id, language, title, code) values (%L, %L, %L, %L)',
    '00000000-0000-0000-0000-000000000002', 'sql', 'Vaicājums', 'select 1'))),
  ('b_ruby', pg_temp.v30_rows(format('insert into compilo_snippets (user_id, language, title, code) values (%L, %L, %L, %L)',
    '00000000-0000-0000-0000-000000000002', 'ruby', 'Rubīns', 'puts 1'))),
  ('c_cpp', pg_temp.v30_rows(format('insert into compilo_snippets (user_id, language, title, code) values (%L, %L, %L, %L)',
    '00000000-0000-0000-0000-000000000002', 'cpp', 'C++', 'int main(){}')));
select string_agg(label || '=' || state, ' | ' order by label) as states from r230;
select (select state from r230 where label = 'a_sql') = '1'
   and (select state from r230 where label = 'b_ruby') like '%23514%'
   and (select state from r230 where label = 'c_cpp') = '1' as language_check_ok;
rollback;

\echo '231. v37 record_payment: vecs rēķins pēc jaunāka ierakstās maksājumos, bet plus_until, klients, abonements un statuss paliek; jaunāks pagarina'
begin;
insert into profiles (id, username) values ('37000000-0000-0000-0000-000000000001', 'v37_buyer');
create temp table r231 (label text, customer text, sub text, status text, period_end timestamptz, plus_until timestamptz, payments bigint);
create function pg_temp.v37_snap(p_label text) returns void language sql as $$
  insert into r231
  select p_label, s.stripe_customer_id, s.stripe_subscription_id, s.status, s.current_period_end,
         (select plus_until from profiles where id = '37000000-0000-0000-0000-000000000001'),
         (select count(*) from payments where user_id = '37000000-0000-0000-0000-000000000001')
  from subscriptions s where s.user_id = '37000000-0000-0000-0000-000000000001'
$$;
select record_payment('37000000-0000-0000-0000-000000000001', 'in_v37_old', 399, 'cus_v37_OLD', 'sub_v37_old', '2030-01-01');
select record_payment('37000000-0000-0000-0000-000000000001', 'in_v37_new', 399, 'cus_v37_NEW', 'sub_v37_new', '2030-03-01');
update subscriptions set status = 'past_due' where user_id = '37000000-0000-0000-0000-000000000001';
select pg_temp.v37_snap('a_after_new');
select record_payment('37000000-0000-0000-0000-000000000001', 'in_v37_replay', 399, 'cus_v37_OLD', 'sub_v37_old', '2030-02-01');
select pg_temp.v37_snap('b_old_replay');
select record_payment('37000000-0000-0000-0000-000000000001', 'in_v37_next', 399, null, 'sub_v37_new', '2030-04-01');
select pg_temp.v37_snap('c_newer');
select string_agg(label || '=' || customer || '/' || sub || '/' || status || '/' || period_end::date || '/' || plus_until::date || '/' || payments, ' | ' order by label) as states from r231;
select (select row(customer, sub, status, period_end, plus_until) from r231 where label = 'a_after_new')
         = (select row(customer, sub, status, period_end, plus_until) from r231 where label = 'b_old_replay') as old_replay_unchanged_ok,
       (select payments from r231 where label = 'b_old_replay') = 3 as old_replay_payment_logged_ok,
       (select row(customer, sub, status, period_end, plus_until) from r231 where label = 'c_newer')
         = row('cus_v37_NEW'::text, 'sub_v37_new'::text, 'active'::text, '2030-04-01'::timestamptz, '2030-04-01'::timestamptz) as newer_extends_ok;
rollback;

\echo '232. v37 record_payment: tas pats stripe_id ar citu klientu un vēlāku periodu neko nemaina (idempotents)'
begin;
insert into profiles (id, username) values ('37000000-0000-0000-0000-000000000002', 'v37_dup');
select record_payment('37000000-0000-0000-0000-000000000002', 'in_v37_dup', 399, 'cus_v37_A', 'sub_v37_dup', '2030-01-01');
create temp table r232 as
  select s.stripe_customer_id, s.current_period_end, p.plus_until
  from subscriptions s join profiles p on p.id = s.user_id where s.user_id = '37000000-0000-0000-0000-000000000002';
select record_payment('37000000-0000-0000-0000-000000000002', 'in_v37_dup', 399, 'cus_v37_B', 'sub_v37_dup', '2031-01-01');
select (select row(s.stripe_customer_id, s.current_period_end, p.plus_until)
          from subscriptions s join profiles p on p.id = s.user_id where s.user_id = '37000000-0000-0000-0000-000000000002')
         = (select row(stripe_customer_id, current_period_end, plus_until) from r232)
   and (select count(*) from payments where stripe_id = 'in_v37_dup') = 1 as duplicate_stripe_id_noop_ok;
rollback;

-- ============================================================
-- v39 (punkts 32): Compilo SQL statuss klases skolotājam (supabase/migrations/20261213220000_v39_compilo_sql_status_core.sql un _rls.sql)
-- ============================================================
-- t skolotājs klasē C (izveidotājs, tātad admin), s1 un s2 skolēni C, ga2 parastas grupas G administrators, ga globālais.
create or replace function pg_temp.v39(p text) returns uuid
language sql immutable as $$
  select (case p
    when 't'   then '00000000-0000-0000-0000-0000000039a1'
    when 's1'  then '00000000-0000-0000-0000-0000000039b1'
    when 's2'  then '00000000-0000-0000-0000-0000000039b2'
    when 'ga2' then '00000000-0000-0000-0000-0000000039c1'
    when 'ga'  then '00000000-0000-0000-0000-000000000001'
    when 'C'   then '39000000-0000-0000-0000-0000000000c1'
    when 'G'   then '39000000-0000-0000-0000-0000000000c2'
  end)::uuid
$$;

create or replace function pg_temp.v39_as(p text) returns void
language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(pg_temp.v39(p)::text, ''), true)
$$;

create or replace function pg_temp.v39_fixture() returns void
language plpgsql as $$
begin
  insert into profiles (id, username) values
    (pg_temp.v39('t'), 'v39_skolotajs'), (pg_temp.v39('s1'), 'v39_a_skolens'),
    (pg_temp.v39('s2'), 'v39_b_skolens'), (pg_temp.v39('ga2'), 'v39_grupas_admins');
  insert into clubs (id, slug, name, kind, created_by) values
    (pg_temp.v39('C'), 'v39-klase', 'V39 klase', 'class', pg_temp.v39('t')),
    (pg_temp.v39('G'), 'v39-grupa', 'V39 grupa', 'group', pg_temp.v39('ga2'));
  insert into club_members (club_id, user_id, role) values
    (pg_temp.v39('C'), pg_temp.v39('s1'), 'member'), (pg_temp.v39('C'), pg_temp.v39('s2'), 'member'),
    (pg_temp.v39('G'), pg_temp.v39('s1'), 'member');
end $$;

create or replace function pg_temp.v39_tables(p_count integer) returns jsonb
language sql immutable as $$
  select coalesce(jsonb_agg(jsonb_build_object('name', 't' || i, 'columns', jsonb_build_array(
           jsonb_build_object('name', 'id', 'type', 'integer', 'pk', true, 'fk', null)))), '[]')
  from generate_series(1, p_count) i
$$;

\echo '233. v39 vaibo_class_sql_status: skolotājs redz 2 skolēnus ar tabulām (bez sevis, pēc vārda); globālais redz 2; skolēns, parastas grupas admins savā grupā un klasē, bez lietotāja 42501'
begin;
select pg_temp.v39_fixture();
select vaibo_save_compilo_sql_status(pg_temp.v39('s1'),
  '[{"name":"skoleni","columns":[{"name":"id","type":"integer","pk":true,"fk":null}]},
    {"name":"atzimes","columns":[{"name":"skolens_id","type":"integer","pk":false,"fk":"skoleni.id"}]}]',
  '["select * from skoleni"]');
select vaibo_save_compilo_sql_status(pg_temp.v39('s2'), pg_temp.v39_tables(1), '[]');
create temp table r233 (label text, state text);
insert into r233 values
  ('a_student', pg_temp.try_msg(format('select vaibo_class_sql_status(%L, %L)', pg_temp.v39('C'), pg_temp.v39('s1')))),
  ('b_group_admin_group', pg_temp.try_msg(format('select vaibo_class_sql_status(%L, %L)', pg_temp.v39('G'), pg_temp.v39('ga2')))),
  ('c_group_admin_class', pg_temp.try_msg(format('select vaibo_class_sql_status(%L, %L)', pg_temp.v39('C'), pg_temp.v39('ga2')))),
  ('d_no_user', pg_temp.try_msg(format('select vaibo_class_sql_status(%L, null)', pg_temp.v39('C')))),
  ('e_global_group', pg_temp.try_msg(format('select vaibo_class_sql_status(%L, %L)', pg_temp.v39('G'), pg_temp.v39('ga'))));
select string_agg(label || '=' || state, ' | ' order by label) as states from r233;
select (select array_agg(distinct state) from r233) = array['42501 Skolēnu SQL darbus redz tikai klases skolotāji.'] as denied_ok,
       (select array_agg(username order by username) from vaibo_class_sql_status(pg_temp.v39('C'), pg_temp.v39('t')))
         = array['v39_a_skolens', 'v39_b_skolens'] as teacher_sees_2_students_ok,
       (select array_agg(jsonb_array_length(tables) order by username) from vaibo_class_sql_status(pg_temp.v39('C'), pg_temp.v39('t')))
         = array[2, 1] as tables_ok,
       (select queries from vaibo_class_sql_status(pg_temp.v39('C'), pg_temp.v39('t')) where username = 'v39_a_skolens')
         = '["select * from skoleni"]'::jsonb as queries_ok,
       (select count(*) from vaibo_class_sql_status(pg_temp.v39('C'), pg_temp.v39('ga'))) = 2 as global_sees_2_ok;
rollback;

\echo '234. v39 forma: 51 tabula, 101 kolonna, vaicājums 2001 zīme, 11 vaicājumi, tables nav masīvs, pk nav bool P0001; tiešs insert ar 51 tabulu, vaicājumu-objektu, vaicājumu 2016 zīmes un >64 KB 23514; 50 tabulas, 10 vaicājumi pa 2000 der; atkārtots saglabājums atjauno rindu'
begin;
select pg_temp.v39_fixture();
create temp table r234 (label text, state text);
insert into r234 values
  ('a_51_tables', pg_temp.try_msg(format('select vaibo_save_compilo_sql_status(%L, %L, %L)', pg_temp.v39('s1'), pg_temp.v39_tables(51), '[]'))),
  ('b_101_columns', pg_temp.try_msg(format('select vaibo_save_compilo_sql_status(%L, %L, %L)', pg_temp.v39('s1'),
     (select jsonb_build_array(jsonb_build_object('name', 't', 'columns', jsonb_agg(jsonb_build_object('name', 'c' || i, 'type', 'text', 'pk', false, 'fk', null))))
      from generate_series(1, 101) i), '[]'))),
  ('c_query_2001', pg_temp.try_msg(format('select vaibo_save_compilo_sql_status(%L, %L, %L)', pg_temp.v39('s1'), '[]', jsonb_build_array(repeat('x', 2001))))),
  ('d_11_queries', pg_temp.try_msg(format('select vaibo_save_compilo_sql_status(%L, %L, %L)', pg_temp.v39('s1'), '[]',
     (select jsonb_agg('select ' || i) from generate_series(1, 11) i)))),
  ('e_tables_object', pg_temp.try_msg(format('select vaibo_save_compilo_sql_status(%L, %L, %L)', pg_temp.v39('s1'), '{"name":"t"}', '[]'))),
  ('f_pk_text', pg_temp.try_msg(format('select vaibo_save_compilo_sql_status(%L, %L, %L)', pg_temp.v39('s1'),
     '[{"name":"t","columns":[{"name":"id","type":"int","pk":"yes","fk":null}]}]', '[]'))),
  ('h_direct_51', pg_temp.try_sql(format('insert into compilo_sql_status (user_id, tables) values (%L, %L)', pg_temp.v39('s2'), pg_temp.v39_tables(51)))),
  ('i_direct_query_object', pg_temp.try_sql(format('insert into compilo_sql_status (user_id, queries) values (%L, %L)', pg_temp.v39('s2'),
     '[{"sql":"select 1"}]'))),
  ('j_max_ok', pg_temp.try_msg(format('select vaibo_save_compilo_sql_status(%L, %L, %L)', pg_temp.v39('s1'), pg_temp.v39_tables(50),
     (select jsonb_agg(repeat(chr(97 + i), 2000)) from generate_series(1, 10) i))));
select string_agg(label || '=' || left(state, 40), ' | ' order by label) as states from r234;
select (select count(*) from r234 where label < 'h' and state like 'P0001 SQL datubāzes aprakstu nevar saglabāt:%') = 6 as invalid_rejected_ok,
       (select state from r234 where label = 'h_direct_51') = '23514' as direct_51_check_ok,
       (select state from r234 where label = 'i_direct_query_object') = '23514' as direct_query_object_check_ok,
       (select state from r234 where label = 'j_max_ok') = 'ok' as max_ok,
       (select jsonb_array_length(tables) * 100 + jsonb_array_length(queries) from compilo_sql_status where user_id = pg_temp.v39('s1')) = 5010 as saved_ok,
       not exists (select 1 from compilo_sql_status where user_id = pg_temp.v39('s2')) as nothing_direct_ok;
-- v39b: saglabājums 2 s laikā neko nemaina (tests 240). Rinda tiek novecināta, lai pārbaudītu atjaunošanu.
update compilo_sql_status set updated_at = now() - interval '3 seconds' where user_id = pg_temp.v39('s1');
select vaibo_save_compilo_sql_status(pg_temp.v39('s1'), pg_temp.v39_tables(1), '["select 1"]');
select (select jsonb_array_length(tables) from compilo_sql_status where user_id = pg_temp.v39('s1')) = 1 as upsert_ok,
       (select count(*) from compilo_sql_status where user_id = pg_temp.v39('s1')) = 1 as one_row_ok,
       pg_temp.try_sql(format('insert into compilo_sql_status (user_id, queries) values (%L, %L)', pg_temp.v39('s2'),
         (select jsonb_agg(repeat(md5(i::text), 63)) from generate_series(1, 10) i))) = '23514' as direct_query_2016_chars_ok;
rollback;
begin;
select pg_temp.v39_fixture();
-- Izmērs atsevišķi no formas: 20 tabulas pa 100 kolonnām ar 63 zīmju vārdiem un tipiem ir derīga forma, bet virs 64 KB.
create temp table r234b as
  select (select jsonb_agg(jsonb_build_object('name', 't' || t, 'columns',
            (select jsonb_agg(jsonb_build_object('name', left(md5(t || 'n' || c) || md5(c || 'n' || t), 63),
                                                 'type', left(md5(t || 't' || c) || md5(c || 't' || t), 63), 'pk', false, 'fk', null))
             from generate_series(1, 100) c)))
          from generate_series(1, 20) t) as tables;
select vaibo_compilo_sql_status_ok(tables, '[]') as big_shape_valid_ok,
       pg_column_size(tables) > 65536 as big_over_64kb_ok,
       pg_temp.try_msg(format('select vaibo_save_compilo_sql_status(%L, %L, %L)', pg_temp.v39('s1'), tables, '[]'))
         like 'P0001 SQL datubāzes aprakstu nevar saglabāt%' as big_save_rejected_ok,
       pg_temp.try_sql(format('insert into compilo_sql_status (user_id, tables) values (%L, %L)', pg_temp.v39('s2'), tables)) = '23514' as big_direct_rejected_ok
from r234b;
rollback;

\echo '235. v39 rls: skolēns rpc_save der, redz tikai savu rindu (s2 rinda 0), rpc_class_sql_status 42501, tiešs insert un vaibo_* 42501; skolotājs rpc redz 2; rpc_clear dzēš tikai savu; viesis rpc_save un select 42501'
begin;
select pg_temp.v39_fixture();
select pg_temp.v22_supabase();
\ir migrations/20261213220100_v39_compilo_sql_status_rls.sql
select vaibo_save_compilo_sql_status(pg_temp.v39('s2'), pg_temp.v39_tables(3), '["select 2"]');
create temp table r235 (label text, state text);
grant insert, select on r235 to anon, authenticated;
select pg_temp.v39_as('s1');
set local role authenticated;
insert into r235 values ('a_rpc_save', pg_temp.try_msg(format('select rpc_save_compilo_sql_status(%L, %L)', pg_temp.v39_tables(2), '["select 1"]')));
insert into r235 select 'b_visible_rows', count(*)::text from compilo_sql_status;
insert into r235 select 'c_other_row', count(*)::text from compilo_sql_status where user_id = pg_temp.v39('s2');
insert into r235 values
  ('d_rpc_class', pg_temp.try_msg(format('select rpc_class_sql_status(%L)', pg_temp.v39('C')))),
  ('e_direct_insert', pg_temp.try_sql(format('insert into compilo_sql_status (user_id) values (%L)', pg_temp.v39('s1')))),
  ('f_direct_update', pg_temp.try_sql(format('update compilo_sql_status set tables = %L', '[]'))),
  ('g_core_class', pg_temp.try_sql(format('select vaibo_class_sql_status(%L, %L)', pg_temp.v39('C'), pg_temp.v39('t')))),
  ('h_core_save', pg_temp.try_sql(format('select vaibo_save_compilo_sql_status(%L, %L, %L)', pg_temp.v39('s2'), '[]', '[]'))),
  ('i_rpc_bad_shape', pg_temp.try_msg(format('select rpc_save_compilo_sql_status(%L, %L)', pg_temp.v39_tables(51), '[]')));
reset role;
select pg_temp.v39_as('t');
set local role authenticated;
insert into r235 select 'j_teacher_rpc', count(*) filter (where tables is not null)::text from rpc_class_sql_status(pg_temp.v39('C'));
reset role;
select pg_temp.v39_as('s1');
set local role authenticated;
insert into r235 values ('k_rpc_clear', pg_temp.try_msg('select rpc_clear_compilo_sql_status()'));
insert into r235 select 'l_own_after_clear', count(*)::text from compilo_sql_status;
reset role;
select set_config('request.jwt.claim.sub', '', true);
set local role anon;
insert into r235 values
  ('m_anon_rpc_save', pg_temp.try_sql(format('select rpc_save_compilo_sql_status(%L, %L)', '[]', '[]'))),
  ('n_anon_select', pg_temp.try_sql('select count(*) from compilo_sql_status')),
  ('o_anon_rpc_class', pg_temp.try_sql(format('select rpc_class_sql_status(%L)', pg_temp.v39('C'))));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r235;
select (select array_agg(state order by label) from r235)
       = array['ok', '1', '0', '42501 Skolēnu SQL darbus redz tikai klases skolotāji.', '42501', '42501', '42501', '42501',
               'P0001 SQL datubāzes aprakstu nevar saglabāt: līdz 50 tabulām, 100 kolonnām tabulā un 10 vaicājumiem līdz 2000 zīmēm.',
               '2', 'ok', '0', '42501', '42501', '42501'] as states_ok,
       not exists (select 1 from compilo_sql_status where user_id = pg_temp.v39('s1')) as cleared_ok,
       (select jsonb_array_length(tables) from compilo_sql_status where user_id = pg_temp.v39('s2')) = 3 as other_row_kept_ok;
rollback;

\echo '236. v39 tiesības: RLS ieslēgts, tikai select politika; rpc_* tikai authenticated (ne anon); vaibo_* ne anon un ne authenticated; search_path ar pg_temp; dzēšot profilu rinda izzūd'
begin;
select pg_temp.v22_supabase();
\ir migrations/20261213220100_v39_compilo_sql_status_rls.sql
select relrowsecurity as rls_enabled_ok from pg_class where oid = 'compilo_sql_status'::regclass;
select array_agg(cmd::text) = array['SELECT'] as only_select_policy_ok from pg_policies where tablename = 'compilo_sql_status';
select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute')) as rpc_grants_ok
from unnest(array['rpc_save_compilo_sql_status(jsonb, jsonb)', 'rpc_clear_compilo_sql_status()', 'rpc_class_sql_status(uuid)']) f;
select bool_and(not has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute')) as core_grants_ok
from unnest(array['vaibo_compilo_sql_status_ok(jsonb, jsonb)', 'vaibo_save_compilo_sql_status(uuid, jsonb, jsonb)',
                  'vaibo_clear_compilo_sql_status(uuid)', 'vaibo_class_sql_status(uuid, uuid)']) f;
select not has_table_privilege('authenticated', 'compilo_sql_status', 'insert')
   and not has_table_privilege('authenticated', 'compilo_sql_status', 'update')
   and not has_table_privilege('authenticated', 'compilo_sql_status', 'delete')
   and not has_table_privilege('anon', 'compilo_sql_status', 'select') as table_grants_ok;
select count(*) = 0 as search_path_pg_temp_ok, coalesce(string_agg(proname, ', '), '') as missing
from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in ('vaibo_compilo_sql_status_ok', 'vaibo_save_compilo_sql_status', 'vaibo_clear_compilo_sql_status',
                  'vaibo_class_sql_status', 'rpc_save_compilo_sql_status', 'rpc_clear_compilo_sql_status', 'rpc_class_sql_status')
  and not exists (select 1 from unnest(proconfig) c where c like 'search_path=%pg_temp%');
select provolatile = 'i' as shape_fn_immutable_ok from pg_proc where oid = 'vaibo_compilo_sql_status_ok(jsonb, jsonb)'::regprocedure;
select pg_temp.v39_fixture();
select vaibo_save_compilo_sql_status(pg_temp.v39('s1'), '[]', '[]');
delete from profiles where id = pg_temp.v39('s1');
select not exists (select 1 from compilo_sql_status where user_id = pg_temp.v39('s1')) as cascade_ok;
rollback;

-- ============================================================
-- v39b: compilo_sql_status pēc izstāšanās un pievienošanās klasei, 2 s ierobežojums
-- (supabase/migrations/20261213220200_v39b_compilo_sql_status_leave_core.sql)
-- ============================================================
-- C2 ir otra klase (skolotājs t, izveidotājs tātad admin).
create or replace function pg_temp.v39b_class2() returns uuid
language sql as $$
  insert into clubs (id, slug, name, kind, created_by)
  values ('39000000-0000-0000-0000-0000000000c3', 'v39b-klase', 'V39b klase', 'class', pg_temp.v39('t'))
  returning id
$$;

\echo '237. v39b izstāšanās: skolēns iziet no vienīgās klases, compilo_sql_status rinda dzēsta; citu skolēnu rinda paliek'
begin;
select pg_temp.v39_fixture();
select vaibo_save_compilo_sql_status(pg_temp.v39('s1'), pg_temp.v39_tables(1), '["select 1"]');
select vaibo_save_compilo_sql_status(pg_temp.v39('s2'), pg_temp.v39_tables(2), '["select 2"]');
delete from club_members where club_id = pg_temp.v39('C') and user_id = pg_temp.v39('s2');
select not exists (select 1 from compilo_sql_status where user_id = pg_temp.v39('s2')) as left_row_deleted_ok,
       exists (select 1 from compilo_sql_status where user_id = pg_temp.v39('s1')) as other_row_kept_ok;
rollback;

\echo '238. v39b paliek citā klasē: s1 klasēs C un C2, iziet no C, rinda paliek; iziet no parastas grupas G, rinda paliek; kļūst par admin C2, rinda dzēsta'
begin;
select pg_temp.v39_fixture();
select pg_temp.v39b_class2();
insert into club_members (club_id, user_id, role) values ('39000000-0000-0000-0000-0000000000c3', pg_temp.v39('s1'), 'member');
select vaibo_save_compilo_sql_status(pg_temp.v39('s1'), pg_temp.v39_tables(1), '["select 1"]');
delete from club_members where club_id = pg_temp.v39('C') and user_id = pg_temp.v39('s1');
select exists (select 1 from compilo_sql_status where user_id = pg_temp.v39('s1')) as still_student_row_kept_ok;
delete from club_members where club_id = pg_temp.v39('G') and user_id = pg_temp.v39('s1');
select exists (select 1 from compilo_sql_status where user_id = pg_temp.v39('s1')) as group_leave_row_kept_ok;
update club_members set role = 'admin' where club_id = '39000000-0000-0000-0000-0000000000c3' and user_id = pg_temp.v39('s1');
select not exists (select 1 from compilo_sql_status where user_id = pg_temp.v39('s1')) as became_admin_row_deleted_ok;
rollback;

\echo '239. v39b pievienošanās: s1 pievienojas klasei C2 kā skolēns, rinda dzēsta; C2 skolotājs neredz vecos vaicājumus; s2 pievienojas parastai grupai G, rinda paliek'
begin;
select pg_temp.v39_fixture();
select pg_temp.v39b_class2();
select vaibo_save_compilo_sql_status(pg_temp.v39('s1'), pg_temp.v39_tables(1), '["select * from vecie"]');
select vaibo_save_compilo_sql_status(pg_temp.v39('s2'), pg_temp.v39_tables(2), '["select 2"]');
insert into club_members (club_id, user_id, role) values ('39000000-0000-0000-0000-0000000000c3', pg_temp.v39('s1'), 'member');
insert into club_members (club_id, user_id, role) values (pg_temp.v39('G'), pg_temp.v39('s2'), 'member');
select not exists (select 1 from compilo_sql_status where user_id = pg_temp.v39('s1')) as join_class_row_deleted_ok,
       (select queries from vaibo_class_sql_status('39000000-0000-0000-0000-0000000000c3', pg_temp.v39('t'))
         where user_id = pg_temp.v39('s1')) is null as new_teacher_no_old_queries_ok,
       exists (select 1 from compilo_sql_status where user_id = pg_temp.v39('s2')) as join_group_row_kept_ok;
rollback;

\echo '240. v39b 2 s ierobežojums: otrs saglabājums 2 s laikā rindu nemaina un nedod kļūdu; nederīga forma 2 s laikā P0001; pēc 3 s saglabājums atjauno'
begin;
select pg_temp.v39_fixture();
select vaibo_save_compilo_sql_status(pg_temp.v39('s1'), pg_temp.v39_tables(1), '["select 1"]');
create temp table r240 as select updated_at from compilo_sql_status where user_id = pg_temp.v39('s1');
select pg_temp.try_msg(format('select vaibo_save_compilo_sql_status(%L, %L, %L)', pg_temp.v39('s1'), pg_temp.v39_tables(3), '["select 3"]'))
         = 'ok' as second_save_silent_ok,
       (select jsonb_array_length(tables) from compilo_sql_status where user_id = pg_temp.v39('s1')) = 1 as tables_unchanged_ok,
       (select queries from compilo_sql_status where user_id = pg_temp.v39('s1')) = '["select 1"]'::jsonb as queries_unchanged_ok,
       (select s.updated_at = r.updated_at from compilo_sql_status s, r240 r where s.user_id = pg_temp.v39('s1')) as updated_at_unchanged_ok,
       pg_temp.try_msg(format('select vaibo_save_compilo_sql_status(%L, %L, %L)', pg_temp.v39('s1'), pg_temp.v39_tables(51), '[]'))
         like 'P0001 SQL datubāzes aprakstu nevar saglabāt%' as bad_shape_still_rejected_ok;
update compilo_sql_status set updated_at = now() - interval '3 seconds' where user_id = pg_temp.v39('s1');
select vaibo_save_compilo_sql_status(pg_temp.v39('s1'), pg_temp.v39_tables(3), '["select 3"]');
select (select jsonb_array_length(tables) from compilo_sql_status where user_id = pg_temp.v39('s1')) = 3 as after_3s_saved_ok;
rollback;

-- ============================================================
-- v40 (punkts 32): klases SQL uzdevums ar automātisku pārbaudi
-- (supabase/migrations/20261213230000_v40_assignment_sql_check_core.sql un _rls.sql)
-- ============================================================
-- v39 fiksācija: t skolotājs klasē C, s1 un s2 skolēni C, ga2 parastas grupas G administrators, ga globālais.
-- Papildus: x svešs lietotājs, A uzdevums klasē C. GA (uzdevums parastā grupā G) tikai testā 249.
create or replace function pg_temp.v40(p text) returns uuid
language sql immutable as $$
  select (case p
    when 'x'  then '00000000-0000-0000-0000-0000000040d1'::uuid
    when 'A'  then '40000000-0000-0000-0000-0000000000a1'::uuid
    when 'GA' then '40000000-0000-0000-0000-0000000000a2'::uuid
    else pg_temp.v39(p)
  end)
$$;

create or replace function pg_temp.v40_expected() returns jsonb
language sql immutable as $$
  select '{"columns":["id","vards"],"rows":[["1","Anna"],["2","Bruno"],["3","Cits"]]}'::jsonb
$$;

-- Rezultāts ar kolonnām id, vards un dotajām rindām.
create or replace function pg_temp.v40_result(p_rows jsonb, p_columns jsonb default '["id","vards"]') returns jsonb
language sql immutable as $$
  select jsonb_build_object('columns', p_columns, 'rows', p_rows)
$$;

create or replace function pg_temp.v40_fixture(p_ordered boolean default false) returns void
language plpgsql as $$
begin
  perform pg_temp.v39_fixture();
  insert into profiles (id, username) values (pg_temp.v40('x'), 'v40_svesais');
  insert into assignments (id, club_id, title, created_by) values
    (pg_temp.v40('A'), pg_temp.v39('C'), 'V40 SQL uzdevums', pg_temp.v39('t'));
  perform vaibo_set_sql_check(pg_temp.v39('t'), pg_temp.v40('A'),
    E'create table skoleni (id int, vards text);\ninsert into skoleni values (1, ''Anna''), (2, ''Bruno''), (3, ''Cits'');',
    pg_temp.v40_expected(), p_ordered);
end $$;

\echo '241. v40 skolotāja tiesības: skolēns set/clear/expected 42501, svešs P0001 Uzdevums nav atrasts; skolotājs expected redz, upsert maina, clear dzēš; bez lietotāja P0001'
begin;
select pg_temp.v40_fixture();
create temp table r241 (label text, state text);
insert into r241 values
  ('a_student_set', pg_temp.try_msg(format('select vaibo_set_sql_check(%L, %L, %L, %L, false)', pg_temp.v40('s1'), pg_temp.v40('A'), 'select 1', pg_temp.v40_expected()))),
  ('b_student_clear', pg_temp.try_msg(format('select vaibo_clear_sql_check(%L, %L)', pg_temp.v40('s1'), pg_temp.v40('A')))),
  ('c_student_expected', pg_temp.try_msg(format('select vaibo_sql_check_expected(%L, %L)', pg_temp.v40('s1'), pg_temp.v40('A')))),
  ('d_outsider_set', pg_temp.try_msg(format('select vaibo_set_sql_check(%L, %L, %L, %L, false)', pg_temp.v40('x'), pg_temp.v40('A'), 'select 1', pg_temp.v40_expected()))),
  ('e_outsider_expected', pg_temp.try_msg(format('select vaibo_sql_check_expected(%L, %L)', pg_temp.v40('x'), pg_temp.v40('A')))),
  ('f_no_user_set', pg_temp.try_msg(format('select vaibo_set_sql_check(null, %L, %L, %L, false)', pg_temp.v40('A'), 'select 1', pg_temp.v40_expected())));
select string_agg(label || '=' || state, ' | ' order by label) as states from r241;
select (select array_agg(state order by label) from r241)
       = array['42501 SQL pārbaudi var iestatīt tikai skolotājs.', '42501 SQL pārbaudi var noņemt tikai skolotājs.',
               '42501 Gaidīto rezultātu redz tikai skolotājs.', 'P0001 Uzdevums nav atrasts.', 'P0001 Uzdevums nav atrasts.',
               'P0001 Uzdevums nav atrasts.'] as denied_ok,
       vaibo_sql_check_expected(pg_temp.v40('t'), pg_temp.v40('A')) = pg_temp.v40_expected() as teacher_expected_ok,
       (select setup_sql like 'create table skoleni%' and not ordered from assignment_sql_checks where assignment_id = pg_temp.v40('A')) as row_ok;
select vaibo_set_sql_check(pg_temp.v40('t'), pg_temp.v40('A'), '', '{"columns":["n"],"rows":[]}', true);
select (select count(*) from assignment_sql_checks where assignment_id = pg_temp.v40('A')) = 1 as upsert_one_row_ok,
       (select setup_sql = '' and ordered and expected = '{"columns":["n"],"rows":[]}'::jsonb
          from assignment_sql_checks where assignment_id = pg_temp.v40('A')) as upsert_changed_ok;
select vaibo_clear_sql_check(pg_temp.v40('t'), pg_temp.v40('A'));
select not exists (select 1 from assignment_sql_checks where assignment_id = pg_temp.v40('A')) as cleared_ok,
       vaibo_sql_check_expected(pg_temp.v40('t'), pg_temp.v40('A')) is null as expected_null_after_clear_ok;
rollback;

\echo '242. v40 setup: skolēns, skolotājs un globālais redz setup_sql un ordered (expected nav atgriežamo kolonnu vidū); svešs, citas grupas admins, bez lietotāja P0001 Uzdevums nav atrasts; bez pārbaudes 0 rindu; izdzēsts uzdevums P0001'
begin;
select pg_temp.v40_fixture(true);
create temp table r242 (label text, state text);
insert into r242 values
  ('a_outsider', pg_temp.try_msg(format('select vaibo_sql_check_setup(%L, %L)', pg_temp.v40('x'), pg_temp.v40('A')))),
  ('b_no_user', pg_temp.try_msg(format('select vaibo_sql_check_setup(null, %L)', pg_temp.v40('A')))),
  ('c_group_admin', pg_temp.try_msg(format('select vaibo_sql_check_setup(%L, %L)', pg_temp.v40('ga2'), pg_temp.v40('A'))));
select string_agg(label || '=' || state, ' | ' order by label) as states from r242;
select (select array_agg(distinct state) from r242) = array['P0001 Uzdevums nav atrasts.'] as outsiders_denied_ok,
       (select setup_sql like 'create table skoleni%' and ordered from vaibo_sql_check_setup(pg_temp.v40('s1'), pg_temp.v40('A'))) as student_sees_setup_ok,
       (select count(*) from vaibo_sql_check_setup(pg_temp.v40('ga'), pg_temp.v40('A'))) = 1 as global_admin_sees_ok,
       (select count(*) from vaibo_sql_check_setup(pg_temp.v40('t'), pg_temp.v40('A'))) = 1 as teacher_sees_ok,
       (select proargnames from pg_proc where oid = 'vaibo_sql_check_setup(uuid, uuid)'::regprocedure)
         = array['p_user', 'p_assignment', 'setup_sql', 'ordered'] as no_expected_column_ok;
select vaibo_clear_sql_check(pg_temp.v40('t'), pg_temp.v40('A'));
select (select count(*) from vaibo_sql_check_setup(pg_temp.v40('s1'), pg_temp.v40('A'))) = 0 as no_check_zero_rows_ok;
select vaibo_set_sql_check(pg_temp.v40('t'), pg_temp.v40('A'), 'select 1', pg_temp.v40_expected(), false);
select assignment_delete(pg_temp.v40('t'), pg_temp.v40('A'));
select pg_temp.try_msg(format('select vaibo_sql_check_setup(%L, %L)', pg_temp.v40('s1'), pg_temp.v40('A')))
         = 'P0001 Uzdevums nav atrasts.' as deleted_assignment_hidden_ok;
rollback;

\echo '243. v40 pareizs rezultāts: passed true, reason null, status submitted; iesniegumā body ir vaicājums (garš vaicājums nogriezts līdz 2000 zīmēm); 1 ieraksts žurnālā'
begin;
select pg_temp.v40_fixture();
select vaibo_check_sql_assignment(pg_temp.v40('s1'), pg_temp.v40('A'), 'select id::text, vards from skoleni order by id',
         pg_temp.v40_expected()) = '{"passed": true, "reason": null, "status": "submitted"}'::jsonb as passed_ok;
select (select body from assignment_submissions where assignment_id = pg_temp.v40('A') and user_id = pg_temp.v40('s1'))
         = 'select id::text, vards from skoleni order by id' as body_is_query_ok,
       (select count(*) from assignment_sql_check_log where user_id = pg_temp.v40('s1')) = 1 as logged_ok;
select (vaibo_check_sql_assignment(pg_temp.v40('s2'), pg_temp.v40('A'), 'select ' || repeat('x', 2493), pg_temp.v40_expected()) ->> 'status')
         = 'submitted' as long_query_ok;
select (select char_length(body) from assignment_submissions where assignment_id = pg_temp.v40('A') and user_id = pg_temp.v40('s2'))
         = 2000 as body_truncated_ok;
rollback;

\echo '244. v40 nepareizs rezultāts: kolonnu vārds, kolonnu secība -> columns; 2 rindas -> row_count; cita vērtība, dublikāts -> rows; nekas nav iesniegts, status null'
begin;
select pg_temp.v40_fixture();
create temp table r244 (label text, result jsonb);
insert into r244 values
  ('a_column_name', vaibo_check_sql_assignment(pg_temp.v40('s1'), pg_temp.v40('A'), 'select 1',
     pg_temp.v40_result('[["1","Anna"],["2","Bruno"],["3","Cits"]]', '["id","vārds"]'))),
  ('b_column_order', vaibo_check_sql_assignment(pg_temp.v40('s1'), pg_temp.v40('A'), 'select 1',
     pg_temp.v40_result('[["Anna","1"],["Bruno","2"],["Cits","3"]]', '["vards","id"]'))),
  ('c_row_count', vaibo_check_sql_assignment(pg_temp.v40('s1'), pg_temp.v40('A'), 'select 1',
     pg_temp.v40_result('[["1","Anna"],["2","Bruno"]]'))),
  ('d_value', vaibo_check_sql_assignment(pg_temp.v40('s1'), pg_temp.v40('A'), 'select 1',
     pg_temp.v40_result('[["1","Anna"],["2","Bruno"],["3","cits"]]'))),
  ('e_duplicate', vaibo_check_sql_assignment(pg_temp.v40('s1'), pg_temp.v40('A'), 'select 1',
     pg_temp.v40_result('[["1","Anna"],["1","Anna"],["2","Bruno"]]')));
select string_agg(label || '=' || result::text, ' | ' order by label) as results from r244;
select (select array_agg(result ->> 'reason' order by label) from r244)
         = array['columns', 'columns', 'row_count', 'rows', 'rows'] as reasons_ok,
       (select bool_and(result -> 'passed' = 'false'::jsonb and result -> 'status' = 'null'::jsonb) from r244) as not_passed_ok,
       not exists (select 1 from assignment_submissions where assignment_id = pg_temp.v40('A')) as nothing_submitted_ok;
rollback;

\echo '245. v40 secība: ordered=false sajauktas rindas der; ordered=true sajauktas rindas -> rows, precīza secība der'
begin;
select pg_temp.v40_fixture(false);
select (vaibo_check_sql_assignment(pg_temp.v40('s1'), pg_temp.v40('A'), 'select 1',
          pg_temp.v40_result('[["3","Cits"],["1","Anna"],["2","Bruno"]]')) ->> 'passed')::boolean as unordered_shuffled_passes_ok;
select vaibo_set_sql_check(pg_temp.v40('t'), pg_temp.v40('A'), 'select 1', pg_temp.v40_expected(), true);
select vaibo_check_sql_assignment(pg_temp.v40('s2'), pg_temp.v40('A'), 'select 1',
         pg_temp.v40_result('[["3","Cits"],["1","Anna"],["2","Bruno"]]'))
         = '{"passed": false, "reason": "rows", "status": null}'::jsonb as ordered_shuffled_fails_ok;
select (vaibo_check_sql_assignment(pg_temp.v40('s2'), pg_temp.v40('A'), 'select 1', pg_temp.v40_expected()) ->> 'passed')::boolean
         as ordered_exact_passes_ok;
rollback;

\echo '246. v40 kas var pārbaudīt: skolotājs 42501; svešs, globālais ne-biedrs, bez lietotāja P0001 Uzdevums nav atrasts; bez pārbaudes P0001; izdzēsts uzdevums P0001; nekas nav žurnālā'
begin;
select pg_temp.v40_fixture();
create temp table r246 (label text, state text);
insert into r246 values
  ('a_teacher', pg_temp.try_msg(format('select vaibo_check_sql_assignment(%L, %L, %L, %L)', pg_temp.v40('t'), pg_temp.v40('A'), 'select 1', pg_temp.v40_expected()))),
  ('b_outsider', pg_temp.try_msg(format('select vaibo_check_sql_assignment(%L, %L, %L, %L)', pg_temp.v40('x'), pg_temp.v40('A'), 'select 1', pg_temp.v40_expected()))),
  ('c_global_admin', pg_temp.try_msg(format('select vaibo_check_sql_assignment(%L, %L, %L, %L)', pg_temp.v40('ga'), pg_temp.v40('A'), 'select 1', pg_temp.v40_expected()))),
  ('d_no_user', pg_temp.try_msg(format('select vaibo_check_sql_assignment(null, %L, %L, %L)', pg_temp.v40('A'), 'select 1', pg_temp.v40_expected())));
select vaibo_clear_sql_check(pg_temp.v40('t'), pg_temp.v40('A'));
insert into r246 values
  ('e_no_check', pg_temp.try_msg(format('select vaibo_check_sql_assignment(%L, %L, %L, %L)', pg_temp.v40('s1'), pg_temp.v40('A'), 'select 1', pg_temp.v40_expected())));
select vaibo_set_sql_check(pg_temp.v40('t'), pg_temp.v40('A'), 'select 1', pg_temp.v40_expected(), false);
select assignment_delete(pg_temp.v40('t'), pg_temp.v40('A'));
insert into r246 values
  ('f_deleted', pg_temp.try_msg(format('select vaibo_check_sql_assignment(%L, %L, %L, %L)', pg_temp.v40('s1'), pg_temp.v40('A'), 'select 1', pg_temp.v40_expected())));
select string_agg(label || '=' || state, ' | ' order by label) as states from r246;
select (select array_agg(state order by label) from r246)
       = array['42501 Skolotājs SQL pārbaudi nepilda.', 'P0001 Uzdevums nav atrasts.', 'P0001 Uzdevums nav atrasts.',
               'P0001 Uzdevums nav atrasts.', 'P0001 Šim uzdevumam nav SQL pārbaudes.', 'P0001 Uzdevums nav atrasts.'] as states_ok,
       not exists (select 1 from assignment_sql_check_log) as nothing_logged_ok;
rollback;

\echo '247. v40 ātruma limits: 60 pārbaudes 10 minūtēs, 61. P0001 un netiek reģistrēta; ieraksti vecāki par 10 min netiek skaitīti un tiek dzēsti; s2 limits atsevišķs'
begin;
select pg_temp.v40_fixture();
insert into assignment_sql_check_log (user_id, created_at) select pg_temp.v40('s1'), now() - interval '11 minutes' from generate_series(1, 100);
insert into assignment_sql_check_log (user_id) select pg_temp.v40('s1') from generate_series(1, 59);
select (vaibo_check_sql_assignment(pg_temp.v40('s1'), pg_temp.v40('A'), 'select 1', pg_temp.v40_result('[]')) ->> 'reason')
         = 'row_count' as check_60_allowed_ok;
select (select count(*) from assignment_sql_check_log where user_id = pg_temp.v40('s1')) = 60 as old_deleted_ok;
select pg_temp.try_msg(format('select vaibo_check_sql_assignment(%L, %L, %L, %L)', pg_temp.v40('s1'), pg_temp.v40('A'), 'select 1', pg_temp.v40_expected()))
         = 'P0001 Pārāk daudz pārbaužu. Pamēģini pēc 10 minūtēm.' as check_61_denied_ok;
select (select count(*) from assignment_sql_check_log where user_id = pg_temp.v40('s1')) = 60 as denied_not_logged_ok,
       not exists (select 1 from assignment_submissions where user_id = pg_temp.v40('s1')) as denied_not_submitted_ok;
select (vaibo_check_sql_assignment(pg_temp.v40('s2'), pg_temp.v40('A'), 'select 1', pg_temp.v40_expected()) ->> 'passed')::boolean
         as other_student_ok;
rollback;

\echo '248. v40 forma: 11 nederīgi expected un p_result P0001, tiešs update 23514; vaicājums tukšs, atstarpes, null, 20001 zīme P0001; setup 20001 P0001 un 23514; robežas der; virs 256 KB P0001 un 23514'
begin;
select pg_temp.v40_fixture();
create temp table r248_bad (label text, value jsonb);
insert into r248_bad values
  ('a_array', '[]'),
  ('b_extra_key', '{"columns":["a"],"rows":[],"x":1}'),
  ('c_no_rows', '{"columns":["a"]}'),
  ('d_0_columns', '{"columns":[],"rows":[]}'),
  ('e_101_columns', (select jsonb_build_object('columns', jsonb_agg('c' || i), 'rows', '[]'::jsonb) from generate_series(1, 101) i)),
  ('f_501_rows', (select jsonb_build_object('columns', '["a"]'::jsonb, 'rows', jsonb_agg(jsonb_build_array(i::text))) from generate_series(1, 501) i)),
  ('g_short_row', '{"columns":["a","b"],"rows":[["1"]]}'),
  ('h_number_cell', '{"columns":["a"],"rows":[[1]]}'),
  ('i_cell_1002', jsonb_build_object('columns', '["a"]'::jsonb, 'rows', jsonb_build_array(jsonb_build_array(repeat('x', 1002))))),
  ('j_null_cell', '{"columns":["a"],"rows":[[null]]}'),
  ('k_column_number', '{"columns":[1],"rows":[]}');
create temp table r248 (label text, state text);
insert into r248 select 'set_' || label,
  pg_temp.try_msg(format('select vaibo_set_sql_check(%L, %L, %L, %L, false)', pg_temp.v40('t'), pg_temp.v40('A'), 'select 1', value)) from r248_bad;
insert into r248 select 'check_' || label,
  pg_temp.try_msg(format('select vaibo_check_sql_assignment(%L, %L, %L, %L)', pg_temp.v40('s1'), pg_temp.v40('A'), 'select 1', value)) from r248_bad;
insert into r248 select 'direct_' || label,
  pg_temp.try_sql(format('update assignment_sql_checks set expected = %L where assignment_id = %L', value, pg_temp.v40('A'))) from r248_bad;
insert into r248 values
  ('q_empty', pg_temp.try_msg(format('select vaibo_check_sql_assignment(%L, %L, %L, %L)', pg_temp.v40('s1'), pg_temp.v40('A'), '', pg_temp.v40_expected()))),
  ('q_spaces', pg_temp.try_msg(format('select vaibo_check_sql_assignment(%L, %L, %L, %L)', pg_temp.v40('s1'), pg_temp.v40('A'), '   ', pg_temp.v40_expected()))),
  ('q_null', pg_temp.try_msg(format('select vaibo_check_sql_assignment(%L, %L, null, %L)', pg_temp.v40('s1'), pg_temp.v40('A'), pg_temp.v40_expected()))),
  ('q_20001', pg_temp.try_msg(format('select vaibo_check_sql_assignment(%L, %L, %L, %L)', pg_temp.v40('s1'), pg_temp.v40('A'), repeat('x', 20001), pg_temp.v40_expected()))),
  ('s_setup_20001', pg_temp.try_msg(format('select vaibo_set_sql_check(%L, %L, %L, %L, false)', pg_temp.v40('t'), pg_temp.v40('A'), repeat('x', 20001), pg_temp.v40_expected()))),
  ('s_direct_setup_20001', pg_temp.try_sql(format('update assignment_sql_checks set setup_sql = %L where assignment_id = %L', repeat('x', 20001), pg_temp.v40('A'))));
select string_agg(label || '=' || left(state, 30), ' | ' order by label) as states from r248;
select (select count(*) from r248 where label like 'set_%' and state like 'P0001 Gaidītais rezultāts:%') = 11 as set_rejected_ok,
       (select count(*) from r248 where label like 'check_%' and state like 'P0001 Rezultāts:%') = 11 as check_rejected_ok,
       (select count(*) from r248 where label like 'direct_%' and state = '23514') = 11 as direct_rejected_ok,
       (select count(*) from r248 where label like 'q_%' and state = 'P0001 Vaicājumam jābūt no 1 līdz 20000 zīmēm.') = 4 as query_rejected_ok,
       (select state from r248 where label = 's_setup_20001') = 'P0001 Sākuma SQL var būt līdz 20000 zīmēm.' as setup_rejected_ok,
       (select state from r248 where label = 's_direct_setup_20001') = '23514' as direct_setup_rejected_ok,
       vaibo_sql_check_expected(pg_temp.v40('t'), pg_temp.v40('A')) = pg_temp.v40_expected() as unchanged_ok,
       not exists (select 1 from assignment_sql_check_log) as invalid_not_logged_ok;
-- Robežas: 100 kolonnas, setup 20000 zīmes; 500 rindas, no tām 100 ar šūnu 1001 zīme (kopā ~100 KB, zem 256 KB);
-- vaicājums 20000 zīmes. 500 rindas pa 1001 zīmei ir ~500 KB, to atsaka izmēra limits (r248b).
select pg_temp.try_msg(format('select vaibo_set_sql_check(%L, %L, %L, %L, false)', pg_temp.v40('t'), pg_temp.v40('A'), repeat('x', 20000),
         (select jsonb_build_object('columns', jsonb_agg('c' || i), 'rows', '[]'::jsonb) from generate_series(1, 100) i))) = 'ok' as max_columns_setup_ok;
create temp table r248_max as
  select jsonb_build_object('columns', '["a"]'::jsonb,
           'rows', jsonb_agg(jsonb_build_array(case when i <= 100 then repeat('x', 1001) else i::text end))) as value
  from generate_series(1, 500) i;
select pg_temp.try_msg(format('select vaibo_set_sql_check(%L, %L, %L, %L, false)', pg_temp.v40('t'), pg_temp.v40('A'), 'select 1', value)) = 'ok' as max_rows_cell_ok,
       (vaibo_check_sql_assignment(pg_temp.v40('s1'), pg_temp.v40('A'), repeat('x', 20000), value) ->> 'passed')::boolean as max_check_passes_ok
from r248_max;
rollback;
begin;
select pg_temp.v40_fixture();
-- Izmērs atsevišķi no formas: 300 rindas pa 100 šūnām ar 32 zīmju md5 ir derīga forma, bet virs 256 KB.
create temp table r248b as
  select (select jsonb_build_object('columns', (select jsonb_agg('c' || c) from generate_series(1, 100) c),
                                    'rows', jsonb_agg((select jsonb_agg(md5(r || '-' || c)) from generate_series(1, 100) c)))
          from generate_series(1, 300) r) as big;
select vaibo_sql_result_ok(big) as big_shape_valid_ok,
       pg_column_size(big) > 262144 as big_over_256kb_ok,
       pg_temp.try_msg(format('select vaibo_set_sql_check(%L, %L, %L, %L, false)', pg_temp.v40('t'), pg_temp.v40('A'), 'select 1', big))
         like 'P0001 Gaidītais rezultāts:%' as big_set_rejected_ok,
       pg_temp.try_sql(format('update assignment_sql_checks set expected = %L where assignment_id = %L', big, pg_temp.v40('A'))) = '23514' as big_direct_rejected_ok,
       pg_temp.try_msg(format('select vaibo_check_sql_assignment(%L, %L, %L, %L)', pg_temp.v40('s1'), pg_temp.v40('A'), 'select 1', big))
         like 'P0001 Rezultāts:%' as big_check_rejected_ok
from r248b;
rollback;

\echo '249. v40 tikai klasē: uzdevums parastā grupā P0001 (v22 assignments_guard); ja tāds tomēr ir: grupas administrators set 42501, globālais ne-biedrs P0001, tiešs insert 23514, pārcelšana 23514'
begin;
select pg_temp.v40_fixture();
select pg_temp.try_msg(format('insert into assignments (id, club_id, title) values (%L, %L, %L)', pg_temp.v40('GA'), pg_temp.v39('G'), 'V40 grupas uzdevums'))
         = 'P0001 Uzdevumi ir tikai klases grupā.' as group_assignment_denied_ok;
-- assignments_guard izslēgts tikai šajā transakcijā, lai pārbaudītu v40 trigeri bez v22 aizsardzības.
alter table assignments disable trigger assignments_guard;
insert into assignments (id, club_id, title, created_by) values (pg_temp.v40('GA'), pg_temp.v39('G'), 'V40 grupas uzdevums', pg_temp.v39('ga2'));
alter table assignments enable trigger assignments_guard;
select pg_temp.try_msg(format('select vaibo_set_sql_check(%L, %L, %L, %L, false)', pg_temp.v40('ga2'), pg_temp.v40('GA'), 'select 1', pg_temp.v40_expected()))
         = '42501 SQL pārbaudi var iestatīt tikai skolotājs.' as group_admin_denied_ok,
       pg_temp.try_msg(format('select vaibo_set_sql_check(%L, %L, %L, %L, false)', pg_temp.v40('ga'), pg_temp.v40('GA'), 'select 1', pg_temp.v40_expected()))
         = 'P0001 Uzdevums nav atrasts.' as global_admin_denied_ok,
       pg_temp.try_sql(format('insert into assignment_sql_checks (assignment_id, setup_sql, expected) values (%L, %L, %L)',
         pg_temp.v40('GA'), 'select 1', pg_temp.v40_expected())) = '23514' as direct_group_insert_denied_ok,
       pg_temp.try_sql(format('update assignment_sql_checks set assignment_id = %L where assignment_id = %L',
         pg_temp.v40('GA'), pg_temp.v40('A'))) = '23514' as move_to_group_denied_ok;
select not exists (select 1 from assignment_sql_checks where assignment_id = pg_temp.v40('GA')) as no_group_row_ok;
rollback;

\echo '250. v40 kaskāde: dzēšot uzdevumu pārbaude izzūd; dzēšot profilu žurnāla rindas izzūd; dzēšot klasi pārbaude izzūd'
begin;
select pg_temp.v40_fixture();
select vaibo_check_sql_assignment(pg_temp.v40('s1'), pg_temp.v40('A'), 'select 1', pg_temp.v40_result('[]'));
delete from assignments where id = pg_temp.v40('A');
select not exists (select 1 from assignment_sql_checks where assignment_id = pg_temp.v40('A')) as assignment_cascade_ok;
delete from profiles where id = pg_temp.v40('s1');
select not exists (select 1 from assignment_sql_check_log where user_id = pg_temp.v40('s1')) as log_cascade_ok;
rollback;
begin;
select pg_temp.v40_fixture();
delete from clubs where id = pg_temp.v39('C');
select not exists (select 1 from assignment_sql_checks) as club_cascade_ok;
rollback;

\echo '251. v40 rls: skolēns un viesis tiešs select/insert/update/delete abās tabulās 42501; skolēns rpc_set/clear/expected 42501, rpc_sql_check_setup redz, rpc_check iesniedz; skolotājs rpc_expected redz, rpc_check 42501; viesis rpc_* 42501'
begin;
select pg_temp.v40_fixture();
select pg_temp.v22_supabase();
\ir migrations/20261213230100_v40_assignment_sql_check_rls.sql
create temp table r251 (label text, state text);
grant insert, select on r251 to anon, authenticated;
select pg_temp.v39_as('s1');
set local role authenticated;
insert into r251 values
  ('a_select_checks', pg_temp.try_sql('select count(*) from assignment_sql_checks')),
  ('b_select_expected', pg_temp.try_sql('select expected from assignment_sql_checks')),
  ('c_insert_checks', pg_temp.try_sql(format('insert into assignment_sql_checks (assignment_id, setup_sql, expected) values (%L, %L, %L)', pg_temp.v40('A'), 'x', pg_temp.v40_expected()))),
  ('d_update_checks', pg_temp.try_sql('update assignment_sql_checks set ordered = true')),
  ('e_delete_checks', pg_temp.try_sql('delete from assignment_sql_checks')),
  ('f_select_log', pg_temp.try_sql('select count(*) from assignment_sql_check_log')),
  ('g_delete_log', pg_temp.try_sql('delete from assignment_sql_check_log')),
  ('h_rpc_set', pg_temp.try_msg(format('select rpc_set_sql_check(%L, %L, %L, false)', pg_temp.v40('A'), 'x', pg_temp.v40_expected()))),
  ('i_rpc_clear', pg_temp.try_msg(format('select rpc_clear_sql_check(%L)', pg_temp.v40('A')))),
  ('j_rpc_expected', pg_temp.try_msg(format('select rpc_sql_check_expected(%L)', pg_temp.v40('A')))),
  ('k_core_expected', pg_temp.try_sql(format('select vaibo_sql_check_expected(%L, %L)', pg_temp.v40('t'), pg_temp.v40('A')))),
  ('l_core_check', pg_temp.try_sql(format('select vaibo_check_sql_assignment(%L, %L, %L, %L)', pg_temp.v40('s2'), pg_temp.v40('A'), 'x', pg_temp.v40_expected())));
insert into r251 select 'm_rpc_setup', count(*)::text from rpc_sql_check_setup(pg_temp.v40('A')) where setup_sql like 'create table skoleni%';
insert into r251 select 'n_rpc_check', rpc_check_sql_assignment(pg_temp.v40('A'), 'select * from skoleni', pg_temp.v40_expected()) ->> 'status';
reset role;
select pg_temp.v39_as('t');
set local role authenticated;
insert into r251 select 'o_teacher_expected', (rpc_sql_check_expected(pg_temp.v40('A')) = pg_temp.v40_expected())::text;
insert into r251 values
  ('p_teacher_check', pg_temp.try_msg(format('select rpc_check_sql_assignment(%L, %L, %L)', pg_temp.v40('A'), 'x', pg_temp.v40_expected())));
reset role;
select set_config('request.jwt.claim.sub', '', true);
set local role anon;
insert into r251 values
  ('q_anon_select', pg_temp.try_sql('select count(*) from assignment_sql_checks')),
  ('r_anon_select_log', pg_temp.try_sql('select count(*) from assignment_sql_check_log')),
  ('s_anon_rpc_setup', pg_temp.try_sql(format('select rpc_sql_check_setup(%L)', pg_temp.v40('A')))),
  ('t_anon_rpc_check', pg_temp.try_sql(format('select rpc_check_sql_assignment(%L, %L, %L)', pg_temp.v40('A'), 'x', pg_temp.v40_expected()))),
  ('u_anon_rpc_set', pg_temp.try_sql(format('select rpc_set_sql_check(%L, %L, %L, false)', pg_temp.v40('A'), 'x', pg_temp.v40_expected())));
reset role;
select string_agg(label || '=' || state, ' | ' order by label) as states from r251;
select (select array_agg(state order by label) from r251)
       = array['42501', '42501', '42501', '42501', '42501', '42501', '42501',
               '42501 SQL pārbaudi var iestatīt tikai skolotājs.', '42501 SQL pārbaudi var noņemt tikai skolotājs.',
               '42501 Gaidīto rezultātu redz tikai skolotājs.', '42501', '42501', '1', 'submitted', 'true',
               '42501 Skolotājs SQL pārbaudi nepilda.', '42501', '42501', '42501', '42501', '42501'] as states_ok,
       (select body from assignment_submissions where assignment_id = pg_temp.v40('A') and user_id = pg_temp.v40('s1'))
         = 'select * from skoleni' as rpc_submitted_body_ok,
       exists (select 1 from assignment_sql_checks where assignment_id = pg_temp.v40('A') and not ordered) as row_unchanged_ok;
rollback;

\echo '252. v40 tiesības: RLS ieslēgts abās tabulās, politiku nav; anon un authenticated bez tabulu tiesībām; rpc_* tikai authenticated; vaibo_* ne anon, ne authenticated; search_path ar pg_temp'
begin;
select pg_temp.v22_supabase();
\ir migrations/20261213230100_v40_assignment_sql_check_rls.sql
select bool_and(relrowsecurity) as rls_enabled_ok from pg_class where oid in ('assignment_sql_checks'::regclass, 'assignment_sql_check_log'::regclass);
select count(*) = 0 as no_policies_ok from pg_policies where tablename in ('assignment_sql_checks', 'assignment_sql_check_log');
select bool_and(not has_table_privilege(r, t, p)) as no_table_grants_ok
from unnest(array['anon', 'authenticated']) r, unnest(array['assignment_sql_checks', 'assignment_sql_check_log']) t,
     unnest(array['select', 'insert', 'update', 'delete']) p;
select bool_and(has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute')) as rpc_grants_ok
from unnest(array['rpc_set_sql_check(uuid, text, jsonb, boolean)', 'rpc_clear_sql_check(uuid)', 'rpc_sql_check_setup(uuid)',
                  'rpc_sql_check_expected(uuid)', 'rpc_check_sql_assignment(uuid, text, jsonb)']) f;
select bool_and(not has_function_privilege('authenticated', f, 'execute') and not has_function_privilege('anon', f, 'execute')) as core_grants_ok
from unnest(array['vaibo_sql_result_ok(jsonb)', 'vaibo_set_sql_check(uuid, uuid, text, jsonb, boolean)', 'vaibo_clear_sql_check(uuid, uuid)',
                  'vaibo_sql_check_expected(uuid, uuid)', 'vaibo_sql_check_setup(uuid, uuid)', 'vaibo_sql_rows_sorted(jsonb)',
                  'vaibo_check_sql_assignment(uuid, uuid, text, jsonb)']) f;
select count(*) = 0 as search_path_pg_temp_ok, coalesce(string_agg(proname, ', '), '') as missing
from pg_proc
where pronamespace = 'public'::regnamespace
  and proname in ('vaibo_sql_result_ok', 'vaibo_assignment_sql_checks_class_only', 'vaibo_set_sql_check', 'vaibo_clear_sql_check',
                  'vaibo_sql_check_expected', 'vaibo_sql_check_setup', 'vaibo_sql_rows_sorted', 'vaibo_check_sql_assignment',
                  'rpc_set_sql_check', 'rpc_clear_sql_check', 'rpc_sql_check_setup', 'rpc_sql_check_expected', 'rpc_check_sql_assignment')
  and not exists (select 1 from unnest(proconfig) c where c like 'search_path=%pg_temp%');
rollback;

\echo '253. v40b: rpc_submit_assignment atsaka uzdevumam ar SQL pārbaudi (P0001), iesniegums nerodas; rpc_check_sql_assignment joprojām iesniedz'
begin;
select pg_temp.v40_fixture();
select pg_temp.v22_supabase();
\ir migrations/20261213230100_v40_assignment_sql_check_rls.sql
\ir migrations/20261213230200_v40b_assignment_sql_check_submit_rls.sql
create temp table r253 (label text, state text);
grant insert, select on r253 to authenticated;
select pg_temp.v39_as('s1');
set local role authenticated;
insert into r253 values
  ('a_direct_submit', pg_temp.try_msg(format('select rpc_submit_assignment(%L, %L)', pg_temp.v40('A'), 'jebkas')));
reset role;
select (select state from r253 where label = 'a_direct_submit') like 'P0001%' as direct_submit_refused_ok,
       not exists (select 1 from assignment_submissions where assignment_id = pg_temp.v40('A') and user_id = pg_temp.v40('s1')) as no_submission_ok;
select pg_temp.v39_as('s1');
set local role authenticated;
select rpc_check_sql_assignment(pg_temp.v40('A'), 'select * from skoleni', pg_temp.v40_expected()) ->> 'status' = 'submitted' as check_still_submits_ok;
reset role;
rollback;

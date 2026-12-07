-- Vaibo: sākuma dati. Droši palaist Supabase pēc schema.sql un rls.sql (lietotājus neveido).
insert into clubs (slug, name, description, is_main)
values ('vaibo', 'Vaibo', 'Galvenais klubs. Visi tiek pievienoti automātiski.', true);

insert into clubs (slug, name, description)
values ('vtdt-web', 'VTDT Web', 'Web izstrāde tehnikumā');

insert into events (club_id, title, location, starts_at, seats, opens_at)
values
((select id from clubs where slug = 'vtdt-web'), 'Python darbnīca', 'VTDT 214. kab.', now() + interval '10 days', 2, now() - interval '1 hour'),
((select id from clubs where slug = 'vtdt-web'), 'Web hakatons', 'VTDT aktu zāle', now() + interval '20 days', 30, now() + interval '2 days');

insert into daily_quests (quest_date, title, tip, xp)
values (current_date, 'Apgriez virkni otrādi', 'Python: s[::-1] apgriež virkni vienā rindā.', 20);

insert into prizes (title, description, xp_cost, stock) values
('Uzlīmju paka', '6 Vaibo uzlīmes pa pastu', 100, 50),
('Mēnesis Vaibo+', 'Kods vienam mēnesim', 300, 20),
('Vieta hakatonā', 'Garantēta vieta nākamajā hakatonā', 500, 10),
('Vaibo hūdijs', 'Melns, ar Vaibi uz muguras', 1500, 5);

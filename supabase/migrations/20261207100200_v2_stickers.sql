-- Vaibo v2: 12 sākuma uzlīmes. Darbojas gan Supabase, gan lokāli.
insert into stickers (slug, name, rarity, animated, plus_only, image_path) values
('zibens',        'Zibens',         'parasta', false, false, '/stickers/zibens.svg'),
('figuriekavas',  'Figūriekavas',   'parasta', false, false, '/stickers/figuriekavas.svg'),
('kafija',        'Kafijas krūze',  'parasta', false, false, '/stickers/kafija.svg'),
('ship-it',       'Ship it',        'reta',    false, false, '/stickers/ship-it.svg'),
('blakts',        'Blakts',         'parasta', false, false, '/stickers/blakts.svg'),
('404',           '404',            'reta',    false, false, '/stickers/404.svg'),
('terminalis',    'Terminālis',     'parasta', false, false, '/stickers/terminalis.svg'),
('pikselu-sirds', 'Pikseļu sirds',  'holo',    true,  true,  '/stickers/pikselu-sirds.svg'),
('rakete',        'Kartona raķete', 'holo',    true,  true,  '/stickers/rakete.svg'),
('kaktuss',       'Kaktuss',        'reta',    false, false, '/stickers/kaktuss.svg'),
('disketes',      'Disketes',       'parasta', false, false, '/stickers/disketes.svg'),
('austinas',      'Austiņas',       'parasta', false, false, '/stickers/austinas.svg')
on conflict (slug) do nothing;

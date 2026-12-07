-- v12b: drošības audita zemie punkti GIF tiesībām (cikls 5). TIKAI Supabase.
-- Palaid pēc 20261208030100_v12_gifs_rls.sql. Atkārtota palaišana ir droša.

-- 1. giphy_gifs.created_at rādīja, kad GIF pirmo reizi nosūtīts (arī privātā grupā). Lasa tikai to, ko rāda lietotne.
revoke select on giphy_gifs from anon, authenticated;
grant select (id, title, width, height) on giphy_gifs to anon, authenticated;

-- 2. posts.gif_url (vecā, nekur nerādītā kolonna) pieņēma jebkuru URL. Rakstīt to vairs nevar.
-- 3. posts.gif_id pēc ziņojuma varēja nomainīt uz citu GIF. Tēmas GIF tagad ir tikai pie izveides, kā ziņām.
revoke insert, update on posts from anon, authenticated;
grant insert (club_id, channel_id, author_id, title, body, tags, gif_id) on posts to authenticated;
grant update (title, body, tags) on posts to authenticated;

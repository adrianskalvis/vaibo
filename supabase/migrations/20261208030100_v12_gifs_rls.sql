-- v12: GIF tiesības. TIKAI Supabase (lomas anon/authenticated, skati no v2_rls).
-- Palaid pēc 20261208030000_v12_gifs_core.sql. Atkārtota palaišana ir droša.

-- giphy_gifs: GIPHY metadati ir publiski, tāpēc lasa arī viesis. Rakstīšanas politiku nav:
-- rindas liek tikai service role pēc GIPHY API pārbaudes, tā apiet RLS.
alter table giphy_gifs enable row level security;
drop policy if exists read_giphy_gifs on giphy_gifs;
create policy read_giphy_gifs on giphy_gifs for select to anon, authenticated using (true);
revoke insert, update, delete, truncate, trigger on giphy_gifs from anon, authenticated;
grant select on giphy_gifs to anon, authenticated;

-- Tēmas: v9 kolonnu tiesības (20261208000300_v9_column_grants_rls.sql) plus gif_id.
revoke insert, update on posts from anon, authenticated;
grant insert (club_id, channel_id, author_id, title, body, tags, gif_url, gif_id) on posts to authenticated;
grant update (title, body, tags, gif_url, gif_id) on posts to authenticated;

-- comments: kolonnu tiesību nav, tabulas insert jau ietver gif_id.
-- messages: insert ir tabulas līmenī (ietver gif_id). update paliek (body, deleted_at) no v2_rls,
-- jo ziņas GIF nemaina. gif_id update tiesību nav, un trigeris guard_message_update to atsaka arī service role.

-- Skati no 20261207100100_v2_rls.sql ar gif_id beigās. create or replace drīkst tikai pievienot kolonnas beigās.
create or replace view public_posts as
select p.id, p.club_id, c.slug as club_slug, c.name as club_name, c.color as club_color,
       p.title, p.body, p.tags, p.score, a.username as author,
       (select count(*) from comments cm where cm.post_id = p.id)::integer as reply_count,
       p.created_at, p.gif_id
from posts p
join clubs c on c.id = p.club_id and c.visibility = 'public'
join profiles a on a.id = p.author_id;

create or replace view public_comments as
select cm.id, cm.post_id, cm.parent_id, a.username as author, cm.body, cm.created_at, cm.gif_id
from comments cm
join posts p on p.id = cm.post_id
join clubs c on c.id = p.club_id and c.visibility = 'public'
join profiles a on a.id = cm.author_id;

-- Vienkārši skati ir atjaunināmi: bez šī revoke anon varētu rakstīt caur tiem ar īpašnieka tiesībām.
revoke all on public_posts, public_comments from public, anon, authenticated;
grant select on public_posts, public_comments to anon, authenticated;

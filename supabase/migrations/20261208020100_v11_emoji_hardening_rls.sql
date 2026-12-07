-- v11: emoji drošības tiesības. TIKAI Supabase (auth.uid(), can_read_club no v2_rls, lomas anon/authenticated).
-- Palaid pēc 20261208020000_v11_emoji_hardening_core.sql. Atkārtota palaišana ir droša.

-- Žurnāls: RLS bez politikām, pārlūkam nekādu tiesību. Raksta tikai security definer trigeris.
alter table emoji_reaction_log enable row level security;
revoke all on emoji_reaction_log from public, anon, authenticated;

-- Katalogs kā stickers: RLS ar lasīšanas politiku, rakstīšanas tiesību nav. Emoji saraksts nav noslēpums, tāpēc arī viesim.
alter table emoji_catalog enable row level security;
drop policy if exists read_emoji_catalog on emoji_catalog;
create policy read_emoji_catalog on emoji_catalog for select to anon, authenticated using (true);
revoke all on emoji_catalog from public, anon, authenticated;
grant select on emoji_catalog to anon, authenticated;

-- Trigera funkcija: Supabase noklusējuma tiesības dod EXECUTE jaunām funkcijām, noņem tās.
revoke execute on function check_emoji_reaction_after() from public, anon, authenticated;

-- emoji_reaction_club: politikas read_emoji_reactions un add_emoji_reaction to sauc kā authenticated,
-- tāpēc EXECUTE paliek. Caur /rpc tā vairs neatklāj privātas grupas ID: bez lasīšanas tiesībām atgriež null.
-- Politikām rezultāts nemainās: can_read_club(null) un is_member(null) ir false, biedram can_read_club ir true.
-- Pamata definīcija (bez can_read_club, lokālajam testam): 20261208010000_v10_emoji_reactions_core.sql.
create or replace function emoji_reaction_club(p_message uuid, p_post uuid, p_comment uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select case when can_read_club(c.club_id) then c.club_id end
  from (select case
          when p_message is not null then
            (select ch.club_id from messages m join channels ch on ch.id = m.channel_id where m.id = p_message)
          when p_post is not null then
            (select p.club_id from posts p where p.id = p_post)
          when p_comment is not null then
            (select p.club_id from comments cm join posts p on p.id = cm.post_id where cm.id = p_comment)
        end as club_id) c
$$;

revoke execute on function emoji_reaction_club(uuid, uuid, uuid) from public, anon;
grant execute on function emoji_reaction_club(uuid, uuid, uuid) to authenticated;

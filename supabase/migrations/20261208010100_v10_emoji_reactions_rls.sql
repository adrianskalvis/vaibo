-- v10: emoji reakciju drošība. TIKAI Supabase (auth.uid(), lomas anon/authenticated, Realtime).
-- Palaid pēc 20261208010000_v10_emoji_reactions_core.sql. Atkārtota palaišana ir droša.

alter table emoji_reactions enable row level security;

-- Lasa tas, kurš drīkst lasīt mērķa grupu. Viesis tabulu nelasa, tikai skatu public_emoji_reactions.
drop policy if exists read_emoji_reactions on emoji_reactions;
create policy read_emoji_reactions on emoji_reactions for select to authenticated
  using (can_read_club(emoji_reaction_club(message_id, post_id, comment_id)));

-- Raksta tikai grupas biedrs savā vārdā. Demo rindas veido tikai sēšanas skripts.
drop policy if exists add_emoji_reaction on emoji_reactions;
create policy add_emoji_reaction on emoji_reactions for insert to authenticated
  with check (user_id = auth.uid() and not is_demo
              and is_member(emoji_reaction_club(message_id, post_id, comment_id)));

-- Noņem tikai savu reakciju. Labošanas politikas nav: emoji maiņa ir dzēšana un jauna rinda.
drop policy if exists remove_emoji_reaction on emoji_reactions;
create policy remove_emoji_reaction on emoji_reactions for delete to authenticated
  using (user_id = auth.uid());

-- Kolonnu tiesības (kā v9): created_at liek trigeris, is_demo pārlūks nevar iestatīt.
revoke all on emoji_reactions from public, anon, authenticated;
grant select (id, message_id, post_id, comment_id, user_id, emoji, created_at) on emoji_reactions to authenticated;
grant insert (message_id, post_id, comment_id, user_id, emoji) on emoji_reactions to authenticated;
grant delete on emoji_reactions to authenticated;

-- Politiku palīgfunkcija: pieslēgtam lietotājam jā, viesim nē.
revoke execute on function emoji_reaction_club(uuid, uuid, uuid) from public, anon;
grant execute on function emoji_reaction_club(uuid, uuid, uuid) to authenticated;
revoke execute on function check_emoji_reaction() from public, anon, authenticated;

-- Realtime: reakcijas parādās čatā un forumā bez pārlādes.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'emoji_reactions') then
      execute 'alter publication supabase_realtime add table public.emoji_reactions';
    end if;
  end if;
end $$;

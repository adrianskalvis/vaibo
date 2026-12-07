-- v9: caurumi, ko 08.12. atrada `npm run db:attack` (scripts/rls-attack.ts), cikls 3.
-- RLS politika izlemj, kuras rindas lietotājs drīkst mainīt, bet ne kuras kolonnas.
-- Tāpēc kolonnu tiesības: lietotājs raksta tikai tās kolonnas, ko lietotne tiešām sūta.

-- 1. Dienas uzdevuma atbildes jaucējkods bija lasāms. Īsas atbildes ("len", "3") var uzminēt pēc jaucējkoda.
revoke select on daily_quests from anon, authenticated;
grant select (id, quest_date, title, tip, xp) on daily_quests to authenticated;

-- 2. rpc_register ļāva pieteikties privātas grupas pasākumam, ja zina tā ID.
create or replace function rpc_register(p_event uuid) returns text
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from events e where e.id = p_event and can_read_club(e.club_id)) then
    raise exception 'Pasākums nav atrasts';
  end if;
  return register_for_event(p_event, auth.uid());
end $$;
revoke execute on function rpc_register(uuid) from public, anon;
grant execute on function rpc_register(uuid) to authenticated;

-- 3, 4, 5. Tēmas: score ielikšana un maiņa, author_id maiņa (administrators varēja uzdoties par citu).
-- forum.ts sūta club_id, author_id, title, body, tags. channel_id liek trigeris posts_channel.
revoke insert, update on posts from anon, authenticated;
grant insert (club_id, channel_id, author_id, title, body, tags, gif_url) on posts to authenticated;
grant update (title, body, tags, gif_url) on posts to authenticated;

-- 6. Grupas izveidotājs varēja ierakstīt discord_role_id, un lib/discord.ts to lomu dotu katram jaunam biedram.
-- clubs.ts sūta name, description, color, visibility, slug, created_by.
revoke insert, update on clubs from anon, authenticated;
grant insert (slug, name, description, color, visibility, interests, created_by) on clubs to authenticated;
grant update (name, description, color, visibility, interests) on clubs to authenticated;

-- 7. Grupas administrators varēja pārrakstīt club_members.user_id un ievilkt grupā citu cilvēku bez piekrišanas.
revoke update on club_members from anon, authenticated;
grant update (role) on club_members to authenticated;

-- 8. is_plus nebija izpildāms lietotājam, tāpēc trigeris guard_plus_cover un profile.ts krita arī Vaibo+ biedriem.
-- profiles.plus_until jau ir lasāms visiem, tāpēc funkcija neko jaunu neatklāj.
grant execute on function is_plus(uuid) to authenticated;

-- 9. TRUNCATE un TRIGGER apiet RLS. PostgREST tos nesūta, bet lietotājam tie nav vajadzīgi.
revoke truncate, trigger on all tables in schema public from anon, authenticated;

-- 10. Sērijas uzlīmes par veciem uzdevumiem (drosibas-audits, cikls 3). Jauns lietotājs varēja izpildīt
-- pagājušos uzdevumus no vecākā uz jaunāko un sērija auga par 1 katru reizi: 30 uzdevumi deva visas 3 uzlīmes.
-- No pārlūka tagad var izpildīt tikai šodienas uzdevumu. Demo skripts sauc complete_quest tieši.
create or replace function rpc_complete_quest(p_quest uuid, p_answer text) returns integer
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from daily_quests where id = p_quest and quest_date = vaibo_today()) then
    raise exception 'Uzdevums nav aktīvs';
  end if;
  if (select answer_hash from daily_quests where id = p_quest) is distinct from encode(digest(lower(trim(p_answer)), 'sha256'), 'hex') then
    raise exception 'Nepareiza atbilde';
  end if;
  return complete_quest(p_quest, auth.uid());
end $$;
revoke execute on function rpc_complete_quest(uuid, text) from public, anon;
grant execute on function rpc_complete_quest(uuid, text) to authenticated;

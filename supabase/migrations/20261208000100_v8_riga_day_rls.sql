-- v8: uzdevumu redzamība pēc Rīgas datuma (skat. v8_riga_day_core.sql).
-- Bija: quest_date <= current_date (UTC). No 00:00 līdz 02:00 Rīgā šodienas uzdevums vēl nebija redzams.
drop policy if exists read_quests on daily_quests;
create policy read_quests on daily_quests for select to authenticated using (quest_date <= vaibo_today());

-- complete_quest ir iekšēja funkcija: pārlūks to sauc tikai caur rpc_complete_quest.
revoke execute on function complete_quest(uuid, uuid) from public, anon, authenticated;
grant execute on function vaibo_today(), vaibo_date(timestamptz) to anon, authenticated;

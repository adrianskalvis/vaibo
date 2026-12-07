-- v4: projektu var iesniegt bez grupas vai grupā, kuras biedrs tu esi.
drop policy if exists submit_ship on ships;
create policy submit_ship on ships for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'pending'
    and (club_id is null or is_member(club_id))
  );

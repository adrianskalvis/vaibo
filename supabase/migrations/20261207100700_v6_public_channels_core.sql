-- v6: viesis redz publisko grupu kanālu sarakstu (tikai nosaukumus).
-- Ziņas viesim paliek slēgtas: messages lasa tikai authenticated ar can_read_club.
create or replace view public_channels as
select ch.id, ch.club_id, ch.kind, ch.slug, ch.name, ch.position
from channels ch
join clubs c on c.id = ch.club_id and c.visibility = 'public';

-- Lokālajā testa datubāzē Supabase lomu nav, tāpēc tiesības piešķir tikai, ja lomas eksistē.
do $$
begin
  revoke all on public_channels from public;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    revoke all on public_channels from anon, authenticated;
    grant select on public_channels to anon, authenticated;
  end if;
end $$;

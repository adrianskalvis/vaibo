-- v5: uzlīmju katalogs viesim (sākumlapas vāks un Vaibo+ priekšskats).
-- Pēc v2 noteikuma viesis jaunās tabulas lasa tikai caur skatiem.
-- Katalogā ir tikai nosaukumi un attēlu ceļi: nekā par lietotājiem.
create or replace view public_stickers as
select id, slug, name, rarity, animated, plus_only, image_path
from stickers;

revoke all on public_stickers from public, anon, authenticated;
grant select on public_stickers to anon, authenticated;

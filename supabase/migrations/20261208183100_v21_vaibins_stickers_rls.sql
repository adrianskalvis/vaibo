-- v21: Vaibiņa uzlīmes, tiesības. TIKAI Supabase (lomas anon/authenticated).
-- Palaid pēc 20261208183000_v21_vaibins_stickers_core.sql. Atkārtota palaišana ir droša.
-- Abas funkcijas sauc tikai trigeris. vaibo_grant_vaibins(svešs ID) pārlūkam ļautu piešķirt uzlīmes citiem.
-- public_stickers skats (v5) ņem visas stickers rindas, tāpēc 6 jaunās viesis redz bez izmaiņām.

revoke execute on function vaibo_grant_vaibins(uuid) from public, anon, authenticated;
revoke execute on function sticker_on_sticker() from public, anon, authenticated;

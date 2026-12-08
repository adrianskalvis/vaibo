-- v18b: izdzēsto ziņu arhīvu lasa tikai globālais administrators (ziņojumu izskatīšanai /admin).
-- Raksta tikai trigeris guard_message_update (security definer). Lietotājiem rakstīšanas tiesību nav.
revoke all on moderation_archive from public, anon, authenticated;
grant select on moderation_archive to authenticated;

drop policy if exists read_moderation_archive on moderation_archive;
create policy read_moderation_archive on moderation_archive for select to authenticated
  using (is_global_admin());

-- Trigera funkciju tieši izsaukt nevar, bet izpildes tiesības tik un tā noņemtas.
revoke execute on function guard_message_update() from public, anon, authenticated;

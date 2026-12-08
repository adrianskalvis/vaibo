-- v13: kolonnu tiesības un pasākumu politikas pēc ļauno ievaddatu cikla (cikls 6). TIKAI Supabase.
-- Palaid pēc 20261208040000_v13_input_hardening_core.sql. Atkārtota palaišana ir droša.
-- Tāpat kā v9: lietotājs raksta tikai tās kolonnas, ko lietotne tiešām sūta.

-- 1. profiles.avatar_url bija maināms no pārlūka. Avatāru liek tikai handle_new_user (security definer).
revoke update on profiles from anon, authenticated;
grant update (username, theme, interests, cover_bg, bio) on profiles to authenticated;

-- 2. reports: created_at (apiet ātruma limitu), status un handled_by bija ierakstāmi pie izveides.
-- report.ts sūta reporter_id, target_type, target_id, reason. admin.ts maina status un handled_by.
revoke insert, update on reports from anon, authenticated;
grant insert (reporter_id, target_type, target_id, reason) on reports to authenticated;
grant update (status, handled_by) on reports to authenticated;

-- 3. ships: created_at, reviewed_by un is_demo bija ierakstāmi pie iesniegšanas.
-- ships.ts sūta user_id, club_id, title, description, repo_url, demo_url. Izskatīšana ir rpc_review_ship.
revoke insert, update on ships from anon, authenticated;
grant insert (user_id, club_id, title, description, repo_url, demo_url) on ships to authenticated;

-- 4. comments: created_at bija ierakstāms (atbildes secība pavedienā). forum.ts sūta post_id, parent_id, author_id, body, gif_id.
-- Labošanas politikas atbildēm nav, tāpēc update tiesības nevajag.
revoke insert, update on comments from anon, authenticated;
grant insert (post_id, parent_id, author_id, body, gif_id) on comments to authenticated;

-- 5. events: grupas administrators varēja ierakstīt created_by = cits lietotājs, is_demo, created_at, opens_at,
-- plus_early_hours un pārlikt pasākumu (club_id) citā savā grupā. events.ts sūta club_id, title, description,
-- location, starts_at, seats, created_by.
revoke insert, update on events from anon, authenticated;
grant insert (club_id, title, description, location, starts_at, seats, created_by) on events to authenticated;
grant update (title, description, location, starts_at, seats) on events to authenticated;

drop policy if exists manage_events on events;
drop policy if exists insert_events on events;
drop policy if exists update_events on events;
drop policy if exists delete_events on events;
create policy insert_events on events for insert to authenticated
  with check (is_club_admin(club_id) and created_by = auth.uid());
create policy update_events on events for update to authenticated
  using (is_club_admin(club_id)) with check (is_club_admin(club_id));
create policy delete_events on events for delete to authenticated
  using (is_club_admin(club_id));

-- 6. Trigeru funkcijas nav sasniedzamas no /rest/v1/rpc.
revoke execute on function guard_report_rate(), guard_club_rate(), guard_member_change() from public, anon, authenticated;
revoke execute on function vaibo_is_user_request() from public, anon, authenticated;

-- v33: indeksi ārējām atslēgām, pēc kurām lietotne filtrē, bet kurām indeksa nebija (BACKLOG punkts 34, ātrums).
-- Darbojas gan Supabase, gan tīrā PostgreSQL 16. Atkārtota palaišana ir droša (if not exists). Noteikumi nemainās.
--   club_members (user_id, joined_at): "manas grupas" grupu joslā katrā lapā (lib/data/clubs.ts getMyClubs) un landingPath.
--                                       Primārā atslēga sākas ar club_id, tāpēc pēc lietotāja tā nepalīdz.
--   comments (post_id, created_at):    foruma tēmas atbildes (lib/data/forum.ts).
--   events (club_id, starts_at):       grupas pasākumu kanāls un sākumlapas tuvākie pasākumi.
--   xp_events (user_id):               rpc_xp_total un līmenis profilā (v23).
--   registrations (user_id, created_at): "Mani pasākumi".

create index if not exists club_members_user_joined on club_members (user_id, joined_at);
create index if not exists comments_post_created on comments (post_id, created_at);
create index if not exists events_club_starts on events (club_id, starts_at);
create index if not exists xp_events_user on xp_events (user_id);
create index if not exists registrations_user_created on registrations (user_id, created_at);

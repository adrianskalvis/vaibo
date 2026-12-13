-- v26: Storage spainis `attachments` pieņem arī video un audio. TIKAI Supabase (storage shēma).
-- Palaid pēc 20261213040000_v26_media_files_core.sql. Atkārtota palaišana ir droša.
-- Limits paliek 10 MB. text/html un image/svg+xml sarakstā nav.
update storage.buckets
   set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp', 'image/gif',
                                  'application/pdf', 'text/plain', 'application/zip', 'application/json',
                                  'video/mp4', 'video/webm', 'audio/mpeg', 'audio/ogg', 'audio/wav']
 where id = 'attachments';

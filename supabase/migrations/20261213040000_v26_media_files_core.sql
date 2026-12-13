-- v26: video un audio pielikumi (BACKLOG punkts 27, failu skatītājs). Atkārtota palaišana ir droša.
-- Serveris tipu nosaka pēc baitiem (lib/files/inspect.ts sniffMime), šis ir otrais slānis datubāzē.
-- HTML, SVG un citi tipi, ko pārlūks izpildītu, joprojām nav atļauti.
alter table attachments drop constraint if exists attachments_mime_type_check;
alter table attachments add constraint attachments_mime_type_check check (mime_type in (
  'image/png', 'image/jpeg', 'image/webp', 'image/gif',
  'application/pdf', 'text/plain', 'application/zip', 'application/json',
  'video/mp4', 'video/webm', 'audio/mpeg', 'audio/ogg', 'audio/wav'));

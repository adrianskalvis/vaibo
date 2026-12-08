-- v18c (cikls 21): moderation_archive rinda pazūd kopā ar ziņu. Bez ārējās atslēgas arhīvā palika rindas
-- no dzēstiem kontiem un testa datiem (db:attack atstāja 2). Konta dzēšana dzēš ziņas, un līdz ar tām arhīvu.
delete from moderation_archive a
where a.target_type = 'message' and not exists (select 1 from messages m where m.id = a.target_id);

alter table moderation_archive drop constraint if exists moderation_archive_message_fkey;
alter table moderation_archive add constraint moderation_archive_message_fkey
  foreign key (target_id) references messages(id) on delete cascade;

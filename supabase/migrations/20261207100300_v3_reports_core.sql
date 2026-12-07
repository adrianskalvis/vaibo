-- v3: "Ziņot" pie čata ziņām. reports.target_type pieņem arī 'message'.
alter table reports drop constraint if exists reports_target_type_check;
alter table reports add constraint reports_target_type_check
  check (target_type in ('post','comment','profile','ship','message'));

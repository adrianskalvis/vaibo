-- v31: Vaibo Compilo saglabātie koda fragmenti (BACKLOG punkts 31). Darbojas gan Supabase, gan tīrā PostgreSQL 16.
-- Politikas un tiesības: 20261213090100_v31_compilo_snippets_rls.sql. Atkārtota palaišana ir droša.
--   1. compilo_snippets: valoda no saraksta, nosaukums 1..80 zīmes bez malu atstarpēm, kods līdz 100 000 zīmēm,
--      ievade (stdin) līdz 10 000 zīmēm. is_shared: lasāms ikvienam pēc saites.
--   2. Līdz 200 fragmentiem lietotājam. Trigeris slēdz profilu ar for no key update (kā v27b), tāpēc divi
--      vienlaicīgi ieraksti nepārsniedz limitu.
--   3. Īpašnieku (user_id) mainīt nevar. created_at liek datubāze, updated_at atjauno katrs update.
--   4. reports.target_type 'compilo_snippet'. Ziņot var par kopīgotu fragmentu vai savu (globālais par jebkuru).

-- ============================================================
-- 1. Tabula
-- ============================================================
create table if not exists compilo_snippets (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references profiles(id) on delete cascade,
  language   text not null,
  title      text not null,
  code       text not null,
  stdin      text not null default '',
  is_shared  boolean not null default false,
  is_demo    boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint compilo_snippets_language_check check (language in ('html', 'javascript', 'python', 'php', 'c', 'cpp')),
  constraint compilo_snippets_title_check check (title = btrim(title) and char_length(title) between 1 and 80),
  constraint compilo_snippets_code_check check (char_length(code) <= 100000),
  constraint compilo_snippets_stdin_check check (char_length(stdin) <= 10000)
);

create index if not exists compilo_snippets_user_idx on compilo_snippets (user_id, updated_at desc);

-- ============================================================
-- 2. Limits un laiki
-- ============================================================
create or replace function guard_compilo_snippet_insert() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_max_per_user constant integer := 200;
  v_count integer;
begin
  -- Slēdzene sakārto viena lietotāja vienlaicīgos ierakstus. no key update: sk. v27b.
  perform 1 from profiles where id = new.user_id for no key update;
  select count(*) into v_count from compilo_snippets where user_id = new.user_id;
  if v_count >= c_max_per_user then
    raise exception 'Saglabāt var līdz 200 koda fragmentiem. Vispirms izdzēs kādu.' using errcode = 'P0001';
  end if;
  new.created_at := now();
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists compilo_snippets_insert on compilo_snippets;
create trigger compilo_snippets_insert before insert on compilo_snippets
  for each row execute function guard_compilo_snippet_insert();

create or replace function guard_compilo_snippet_update() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.user_id is distinct from old.user_id then
    raise exception 'Fragmenta īpašnieku mainīt nevar.' using errcode = 'P0001';
  end if;
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists compilo_snippets_update on compilo_snippets;
create trigger compilo_snippets_update before update on compilo_snippets
  for each row execute function guard_compilo_snippet_update();

-- ============================================================
-- 3. Ziņot par fragmentu
-- ============================================================
alter table reports drop constraint if exists reports_target_type_check;
alter table reports add constraint reports_target_type_check
  check (target_type in ('post', 'comment', 'profile', 'ship', 'message', 'assignment', 'submission', 'club_tag',
                         'compilo_snippet'));

-- v30 funkcija plus 'compilo_snippet'. Redzamība kā read politikas: kopīgots, savs vai globālais administrators.
create or replace function guard_report_target() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if new.target_type = 'assignment' and not exists (
       select 1 from assignments s
       where s.id = new.target_id and s.deleted_at is null
         and (vaibo_is_global_admin(new.reporter_id)
              or exists (select 1 from club_members m where m.club_id = s.club_id and m.user_id = new.reporter_id))) then
    raise exception 'Uzdevums nav atrasts.' using errcode = 'P0001';
  end if;
  if new.target_type = 'submission' and not exists (
       select 1 from assignment_submissions sub join assignments s on s.id = sub.assignment_id
       where sub.id = new.target_id
         and (sub.user_id = new.reporter_id
              or vaibo_is_teacher(s.club_id, new.reporter_id)
              or vaibo_is_global_admin(new.reporter_id))) then
    raise exception 'Iesniegums nav atrasts.' using errcode = 'P0001';
  end if;
  if new.target_type = 'club_tag' and not exists (
       select 1 from club_tags t join clubs c on c.id = t.club_id
       where t.id = new.target_id
         and (c.visibility = 'public'
              or vaibo_is_global_admin(new.reporter_id)
              or exists (select 1 from club_members m where m.club_id = t.club_id and m.user_id = new.reporter_id)
              or vaibo_club_tag_has_public_post(t.id))) then
    raise exception 'Birka nav atrasta.' using errcode = 'P0001';
  end if;
  if new.target_type = 'compilo_snippet' and not exists (
       select 1 from compilo_snippets s
       where s.id = new.target_id
         and (s.is_shared or s.user_id = new.reporter_id or vaibo_is_global_admin(new.reporter_id))) then
    raise exception 'Koda fragments nav atrasts.' using errcode = 'P0001';
  end if;
  return new;
end $$;

revoke execute on function guard_compilo_snippet_insert(), guard_compilo_snippet_update() from public;

-- v36 (punkts 32): Compilo koda fragmentos atļauta valoda 'sql'.
-- Darbojas gan Supabase, gan tīrā PostgreSQL 16. Atkārtota palaišana ir droša.
alter table compilo_snippets drop constraint if exists compilo_snippets_language_check;
alter table compilo_snippets add constraint compilo_snippets_language_check
  check (language in ('html', 'javascript', 'python', 'php', 'c', 'cpp', 'sql'));

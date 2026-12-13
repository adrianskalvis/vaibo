-- v25c: guard_message_forward_update kā security definer. Tā izsauc vaibo_jwt_sub(), kam authenticated
-- nav execute tiesību (v20b), tāpēc katrs ziņas labojums Supabase krita ar 42501. Lokālie testi to neredzēja,
-- jo pg_temp.v22_supabase dod execute uz visām funkcijām. Funkcija tikai pārbauda un met kļūdu, datus neraksta.
create or replace function guard_message_forward_update() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := vaibo_jwt_sub();
begin
  if new.forwarded_from is distinct from old.forwarded_from then
    raise exception 'Ziņai var mainīt tikai tekstu vai to dzēst';
  end if;
  if old.forwarded_from is not null and new.body is not null then
    raise exception 'Pārsūtītu ziņu labot nevar';
  end if;
  if new.body is distinct from old.body and new.deleted_at is null
     and v_uid is not null and v_uid <> old.author_id then
    raise exception 'Labot var tikai savu ziņu';
  end if;
  return new;
end $$;

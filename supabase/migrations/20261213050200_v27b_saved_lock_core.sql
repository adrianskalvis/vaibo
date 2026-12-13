-- v27b: saglabāšanas trigeris slēdz profilu ar `for no key update` (drosibas-audits, nakts 3 cikls 6-7).
-- `for update` konfliktē ar ārējo atslēgu `key share` slēdzenēm (sk. v11), un divas vairāku komandu
-- transakcijas var nonākt strupceļā. Piespraušanas trigeris jau lieto `for no key update`.
-- Atkārtota palaišana ir droša.
create or replace function check_saved_item() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  c_max_total      constant integer := 500;
  c_max_per_minute constant integer := 30;
  v_count integer;
begin
  perform 1 from profiles where id = new.user_id for no key update;
  select count(*) into v_count from saved_items where user_id = new.user_id;
  if v_count >= c_max_total then
    raise exception 'Saglabāt var līdz 500 ierakstiem. Vispirms izdzēs kādu no saraksta.';
  end if;
  perform vaibo_menu_rate_check(new.user_id, 'save', c_max_per_minute);
  new.created_at := now();
  return new;
end $$;

-- v37: record_payment ignorē vēlu atkārtotu vecu Stripe rēķinu.
-- Darbojas gan Supabase, gan tīrā PostgreSQL 16. Atkārtota palaišana ir droša.
--   Audits "Nakts 4, cikls 7": vecs rēķins pēc jaunāka (Stripe atkārto notikumus nejaušā secībā)
--   līdz v37 uzlika veco stripe_customer_id un stripe_subscription_id un statusu 'active'.
--   Tagad: tas pats stripe_id otrreiz neko nemaina (arī abonementu).
--   Ja p_period_end ir agrāks par jau saglabāto current_period_end, maksājums tiek ierakstīts,
--   bet abonements un plus_until paliek kā bija. Abonementa rinda tiek bloķēta ar FOR UPDATE.
--   Vienāds vai vēlāks periods strādā kā v35.
--   create or replace saglabā tiesības no 20261207100100_v2_rls.sql (tikai service_role), tāpēc grant šeit nav.

create or replace function record_payment(
  p_user uuid, p_stripe_payment text, p_amount integer,
  p_customer text, p_subscription text, p_period_end timestamptz
) returns void
language plpgsql set search_path = public, pg_temp as $$
declare
  v_period_end timestamptz;
begin
  insert into payments (user_id, stripe_id, amount_cents, status)
  values (p_user, p_stripe_payment, p_amount, 'paid')
  on conflict (stripe_id) do nothing;
  if not found then
    return;                                     -- dubults webhook neko nemaina
  end if;

  select s.current_period_end into v_period_end
    from subscriptions s where s.user_id = p_user
     for update;
  if v_period_end is not null and p_period_end < v_period_end then
    return;                                     -- vecs rēķins: abonements un plus_until netiek atgriezti
  end if;

  insert into subscriptions (user_id, stripe_customer_id, stripe_subscription_id, status, current_period_end)
  values (p_user,
          coalesce(p_customer, (select s.stripe_customer_id from subscriptions s where s.user_id = p_user)),
          p_subscription, 'active', p_period_end)
  on conflict (user_id) do update
    set status = 'active',
        stripe_customer_id = coalesce(excluded.stripe_customer_id, subscriptions.stripe_customer_id),
        stripe_subscription_id = excluded.stripe_subscription_id,
        current_period_end = greatest(subscriptions.current_period_end, excluded.current_period_end),
        updated_at = now();

  update profiles
     set plus_until = greatest(coalesce(plus_until, p_period_end), p_period_end)
   where id = p_user;
end $$;

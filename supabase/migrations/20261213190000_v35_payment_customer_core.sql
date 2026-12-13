-- v35: record_payment atjauno stripe_customer_id.
-- Darbojas gan Supabase, gan tīrā PostgreSQL 16. Atkārtota palaišana ir droša.
--   Lietotājs atceļ abonementu un nopērk jaunu ar citu Stripe klientu. Līdz v35 rindā palika vecais klients,
--   un Customer Portal (lib/actions/plus.ts, openBillingPortal) atvēra nepareizo klientu.
--   NULL klients atstāj esošo: subscriptions.stripe_customer_id ir not null, tāpēc insert vērtība ņem esošo klientu.
--   Pārējais ķermenis ir v2 (20261207100000_v2_core.sql) burtiski.
--   create or replace saglabā tiesības no 20261207100100_v2_rls.sql (tikai service_role), tāpēc grant šeit nav.

create or replace function record_payment(
  p_user uuid, p_stripe_payment text, p_amount integer,
  p_customer text, p_subscription text, p_period_end timestamptz
) returns void
language plpgsql set search_path = public, pg_temp as $$
begin
  insert into payments (user_id, stripe_id, amount_cents, status)
  values (p_user, p_stripe_payment, p_amount, 'paid')
  on conflict (stripe_id) do nothing;          -- dubults webhook neko nemaina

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

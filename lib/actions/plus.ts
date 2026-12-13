"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getSession } from "@/lib/data/me";
import { serverEnv } from "@/lib/env";
import { CHECKOUT_LOOK, GIFT_CENTS, PLUS_MONTH_CENTS, getStripe } from "@/lib/stripe";
import type { ActionResult } from "@/lib/types";

const checkoutSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("plus") }),
  z.object({ kind: z.literal("gift"), months: z.union([z.literal(1), z.literal(3), z.literal(12)]) }),
]);

// Atver Stripe Checkout testa režīmā. Maksājumu ieraksta tikai webhook pēc paraksta pārbaudes.
export async function startCheckout(input: z.input<typeof checkoutSchema>): Promise<ActionResult<{ url: string }>> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Nepareiza izvēle." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const stripe = getStripe();
  if (!stripe) return { ok: false, error: "Maksājumi vēl nav ieslēgti." };
  // K cikls 10: otrs abonements, kamēr pirmais darbojas, nozīmētu dubultu maksu, un record_payment (v37)
  // agrāka perioda rēķinu neņem vērā. Poga to slēpj, serveris to aizliedz.
  if (parsed.data.kind === "plus") {
    const { data: sub } = await sb
      .from("subscriptions")
      .select("status, current_period_end")
      .eq("user_id", user.id)
      .maybeSingle();
    const running = sub?.status === "active" && sub.current_period_end && new Date(sub.current_period_end as string) > new Date();
    if (running) return { ok: false, error: "Tev Vaibo+ jau ir ieslēgts. Abonementu pārvaldi ar pogu \"Pārvaldīt abonementu\"." };
  }

  const site = serverEnv.siteUrl;
  const base = { ...CHECKOUT_LOOK, client_reference_id: user.id, cancel_url: `${site}/vaibo-plus#plans` };
  try {
    const session =
      parsed.data.kind === "plus"
        ? await stripe.checkout.sessions.create({
            ...base,
            mode: "subscription",
            line_items: [
              serverEnv.stripePricePlus
                ? { price: serverEnv.stripePricePlus, quantity: 1 }
                : {
                    quantity: 1,
                    price_data: { currency: "eur", unit_amount: PLUS_MONTH_CENTS, recurring: { interval: "month" }, product_data: { name: "Vaibo+" } },
                  },
            ],
            metadata: { user_id: user.id, kind: "plus" },
            subscription_data: { metadata: { user_id: user.id } },
            success_url: `${site}/vaibo-plus/paldies?s={CHECKOUT_SESSION_ID}`,
          })
        : await stripe.checkout.sessions.create({
            ...base,
            mode: "payment",
            line_items: [
              {
                quantity: 1,
                price_data: {
                  currency: "eur",
                  unit_amount: GIFT_CENTS[parsed.data.months],
                  product_data: { name: `Vaibo+ dāvana, ${parsed.data.months} mēn.` },
                },
              },
            ],
            metadata: { user_id: user.id, kind: "gift", months: String(parsed.data.months) },
            success_url: `${site}/vaibo-plus?dovana={CHECKOUT_SESSION_ID}`,
          });
    if (!session.url) return { ok: false, error: "Stripe neatdeva saiti." };
    return { ok: true, data: { url: session.url } };
  } catch (e) {
    console.error("startCheckout", e instanceof Error ? e.message : e);
    return { ok: false, error: "Stripe neatbild. Pamēģini pēc brīža." };
  }
}

const codeSchema = z.string().trim().toUpperCase().regex(/^[A-F0-9]{10}$/);

// Kods der vienreiz. Pārbaude un plus_until pagarināšana notiek redeem_gift ar FOR UPDATE.
export async function redeemGift(code: string): Promise<ActionResult<{ until: string }>> {
  const parsed = codeSchema.safeParse(code);
  if (!parsed.success) return { ok: false, error: "Tāda koda nav." };
  const { sb, user } = await getSession();
  if (!user) redirect("/ienakt");
  const { data, error } = await sb.rpc("rpc_redeem_gift", { p_code: parsed.data });
  if (error) {
    if (error.message.includes("jau ir paņemts")) return { ok: false, error: "Šis kods jau ir paņemts." };
    if (error.message.includes("nav atrasts")) return { ok: false, error: "Tāda koda nav." };
    console.error("redeemGift", error.message);
    return { ok: false, error: "Neizdevās. Pamēģini vēlreiz." };
  }
  return { ok: true, data: { until: String(data) } };
}

// Atcelšana, kartes maiņa un rēķini caur Stripe Customer Portal. Klientu ņem no paša abonementa rindas (RLS own_subs).
export async function openBillingPortal(): Promise<ActionResult<{ url: string }>> {
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const stripe = getStripe();
  if (!stripe) return { ok: false, error: "Maksājumi vēl nav ieslēgti." };
  const { data: sub } = await sb.from("subscriptions").select("stripe_customer_id").eq("user_id", user.id).maybeSingle();
  if (!sub?.stripe_customer_id) return { ok: false, error: "Tev vēl nav abonementa. Plānu izvēlies Vaibo+ lapā." };
  try {
    const session = await stripe.billingPortal.sessions.create({
      customer: sub.stripe_customer_id as string,
      locale: "lv",
      return_url: `${serverEnv.siteUrl}/vaibo-plus#plans`,
      configuration: await portalConfiguration(stripe),
    });
    return { ok: true, data: { url: session.url } };
  } catch (e) {
    console.error("openBillingPortal", e instanceof Error ? e.message : e);
    return { ok: false, error: "Stripe neatbild. Pamēģini pēc brīža." };
  }
}

let portalConfigId: string | null = null;

// Portāla iestatījumi: rēķini, kartes maiņa, atcelšana perioda beigās. Plāna maiņas nav. Izveido vienreiz, ja kontā to nav.
async function portalConfiguration(stripe: NonNullable<ReturnType<typeof getStripe>>): Promise<string> {
  if (portalConfigId) return portalConfigId;
  // Tikai Vaibo izveidotā konfigurācija: Stripe noklusējumā var būt ieslēgta plāna maiņa, ko record_payment negaida.
  const existing = await stripe.billingPortal.configurations.list({ active: true, limit: 100 });
  const config =
    existing.data.find((c) => c.metadata?.app === "vaibo") ??
    (await stripe.billingPortal.configurations.create({
      metadata: { app: "vaibo" },
      business_profile: { headline: "Vaibo+ abonements" },
      features: {
        invoice_history: { enabled: true },
        payment_method_update: { enabled: true },
        subscription_cancel: { enabled: true, mode: "at_period_end" },
      },
    }));
  portalConfigId = config.id;
  return config.id;
}

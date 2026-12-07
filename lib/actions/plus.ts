"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getSession } from "@/lib/data/me";
import { serverEnv } from "@/lib/env";
import { GIFT_CENTS, PLUS_MONTH_CENTS, getStripe } from "@/lib/stripe";
import type { ActionResult } from "@/lib/types";

const checkoutSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("plus") }),
  z.object({ kind: z.literal("gift"), months: z.union([z.literal(1), z.literal(3), z.literal(12)]) }),
]);

// Atver Stripe Checkout testa režīmā. Maksājumu ieraksta tikai webhook pēc paraksta pārbaudes.
export async function startCheckout(input: z.input<typeof checkoutSchema>): Promise<ActionResult<{ url: string }>> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Nepareiza izvēle." };
  const { user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const stripe = getStripe();
  if (!stripe) return { ok: false, error: "Maksājumi vēl nav ieslēgti." };

  const site = serverEnv.siteUrl;
  const base = { client_reference_id: user.id, locale: "lv" as const, cancel_url: `${site}/vaibo-plus` };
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
            success_url: `${site}/vaibo-plus?ok=1`,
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

import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { flags, serverEnv } from "@/lib/env";
import { GIFT_CENTS, getStripe } from "@/lib/stripe";

const uuid = z.uuid();
const months = z.enum(["1", "3", "12"]).transform((m) => Number(m) as 1 | 3 | 12);

// Stripe webhook. Paraksts obligāts. Dubults notikums neko nemaina (unique stripe_id datubāzē).
export async function POST(req: NextRequest) {
  const stripe = getStripe();
  if (!stripe || !flags.stripeWebhook) return NextResponse.json({ error: "disabled" }, { status: 503 });

  const signature = req.headers.get("stripe-signature");
  if (!signature) return NextResponse.json({ error: "no signature" }, { status: 400 });
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), signature, serverEnv.stripeWebhookSecret);
  } catch {
    return NextResponse.json({ error: "bad signature" }, { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed") await handleGift(event.data.object);
    if (event.type === "invoice.paid") await handleInvoice(event.data.object);
  } catch (e) {
    console.error("stripe webhook", event.type, e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "handler failed" }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}

// Dāvana: vienreizējs maksājums, kods piesaistīts Checkout sesijai.
async function handleGift(session: Stripe.Checkout.Session) {
  if (session.mode !== "payment" || session.metadata?.kind !== "gift" || session.payment_status !== "paid") return;
  const buyer = uuid.parse(session.metadata.user_id);
  const m = months.parse(session.metadata.months);
  if (session.amount_total !== GIFT_CENTS[m]) throw new Error("gift amount mismatch");
  const { error } = await createAdminClient().rpc("create_gift_code", {
    p_buyer: buyer,
    p_months: m,
    p_stripe_payment: session.id,
    p_amount: session.amount_total,
  });
  if (error) throw new Error(error.message);
}

// Abonements: katrs apmaksāts rēķins pagarina plus_until līdz perioda beigām.
async function handleInvoice(invoice: Stripe.Invoice) {
  const sub = invoice.parent?.subscription_details;
  if (!sub || !invoice.id || invoice.amount_paid <= 0) return;
  const user = uuid.parse(sub.metadata?.user_id);
  const periodEnd = invoice.lines.data[0]?.period?.end;
  if (!periodEnd) throw new Error("no period end");
  const customer = typeof invoice.customer === "string" ? invoice.customer : (invoice.customer?.id ?? "");
  const subscription = typeof sub.subscription === "string" ? sub.subscription : sub.subscription.id;
  const { error } = await createAdminClient().rpc("record_payment", {
    p_user: user,
    p_stripe_payment: invoice.id,
    p_amount: invoice.amount_paid,
    p_customer: customer,
    p_subscription: subscription,
    p_period_end: new Date(periodEnd * 1000).toISOString(),
  });
  if (error) throw new Error(error.message);
}

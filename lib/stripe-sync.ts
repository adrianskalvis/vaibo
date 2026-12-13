import "server-only";
import type Stripe from "stripe";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";

const uuid = z.uuid();

// Apmaksāts abonementa rēķins pagarina plus_until līdz perioda beigām.
// Sauc webhook un lapa /vaibo-plus/paldies. Dubults izsaukums neko nemaina (unique stripe_id).
export async function recordPaidInvoice(invoice: Stripe.Invoice, expectedUser?: string): Promise<void> {
  const sub = invoice.parent?.subscription_details;
  if (!sub || !invoice.id || invoice.amount_paid <= 0 || invoice.status !== "paid") return;
  const user = uuid.parse(sub.metadata?.user_id);
  if (expectedUser && user !== expectedUser) return;
  const periodEnd = invoice.lines.data[0]?.period?.end;
  if (!periodEnd) throw new Error("no period end");
  // Bez klienta sūta null: record_payment (v35) tad patur jau saglabāto klientu.
  const customer = typeof invoice.customer === "string" ? invoice.customer : (invoice.customer?.id ?? null);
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

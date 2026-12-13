import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Sparkle } from "@phosphor-icons/react/dist/ssr";
import { PageHeader } from "@/components/shell/PageHeader";
import { MascotSlot } from "@/components/ui/MascotSlot";
import { ButtonLink } from "@/components/ui/Button";
import { getMe, getSession } from "@/lib/data/me";
import { getStripe } from "@/lib/stripe";
import { recordPaidInvoice } from "@/lib/stripe-sync";
import { formatUntilDate } from "@/lib/format";

export const metadata: Metadata = { title: "Vaibo+ ir ieslēgts" };

const SESSION_ID = /^cs_test_[A-Za-z0-9]{10,100}$/;

// Ja webhook vēl nav atnācis, lapa pati pārbauda sesiju Stripe un ieraksta rēķinu (tas pats ceļš, ko webhook).
async function confirmSession(sessionId: string, userId: string): Promise<void> {
  const stripe = getStripe();
  if (!stripe) return;
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId, { expand: ["invoice"] });
    if (session.client_reference_id !== userId || session.mode !== "subscription" || session.payment_status !== "paid") return;
    if (session.invoice && typeof session.invoice !== "string") await recordPaidInvoice(session.invoice, userId);
  } catch (e) {
    console.error("confirmSession", e instanceof Error ? e.message : e);
  }
}

// getMe ir kešots pieprasījuma laikā, tāpēc pēc ieraksta plus_until lasa vēlreiz.
async function freshPlusUntil(userId: string): Promise<string | null> {
  const { sb } = await getSession();
  const { data } = await sb.from("profiles").select("plus_until").eq("id", userId).maybeSingle();
  return (data?.plus_until as string | null) ?? null;
}

// Lapa pēc apmaksas (BACKLOG punkts 21): Vaibiņš "mirklis", statuss un poga atpakaļ.
export default async function PlusThanksPage({ searchParams }: PageProps<"/vaibo-plus/paldies">) {
  const { s } = await searchParams;
  const before = await getMe();
  if (!before) redirect("/ienakt");
  const sessionId = typeof s === "string" && SESSION_ID.test(s) ? s : null;
  if (sessionId && !before.isPlus) await confirmSession(sessionId, before.id);
  const until = before.isPlus || !sessionId ? before.profile.plus_until : await freshPlusUntil(before.id);
  const on = Boolean(until && new Date(until) > new Date());

  return (
    <>
      <PageHeader title="Vaibo+" icon={<Sparkle weight="fill" size={22} />} />
      <div data-color="plume" className="flex flex-1 items-center justify-center overflow-y-auto p-6">
        <div role="status" className="flex max-w-md flex-col items-center text-center">
          <MascotSlot mood="mirklis" size={180} className="mb-6" />
          <h2 className="font-display text-4xl font-extrabold md:text-5xl">
            {on ? "Vaibo+ ir ieslēgts" : "Maksājums vēl nav apstiprināts"}
          </h2>
          <p className="mt-3 text-muted">
            {on && until
              ? `Spēkā līdz ${formatUntilDate(until)}. Stripe to pagarinās katru mēnesi, līdz tu atcel.`
              : "Stripe parasti apstiprina dažās sekundēs. Atjauno lapu pēc brīža."}
          </p>
          <ButtonLink href="/vaibo-plus" size="lg" className="mt-8">
            Atvērt Vaibo+
          </ButtonLink>
        </div>
      </div>
    </>
  );
}

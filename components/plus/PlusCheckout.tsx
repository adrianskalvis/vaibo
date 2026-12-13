"use client";

import { useState, useTransition } from "react";
import { Gift } from "@phosphor-icons/react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { startCheckout } from "@/lib/actions/plus";
import { cx } from "@/lib/cx";

type Months = 1 | 3 | 12;

interface PlusCheckoutProps {
  enabled: boolean;
  subscribed?: boolean;
  signedIn: boolean;
  month: { price: string };
  year: { price: string; saving: string };
  gifts: Array<{ months: Months; label: string }>;
}

const MONTH_WORDS: Record<Months, string> = { 1: "1 mēnesis", 3: "3 mēneši", 12: "12 mēneši" };

type CheckoutInput = Parameters<typeof startCheckout>[0];

function PlanCard({ title, price, note, children }: { title: string; price: string; note: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col rounded-[20px] bg-surface p-5">
      <h3 className="font-display text-2xl font-bold">{title}</h3>
      <p className="mt-2 font-display text-4xl font-extrabold">{price}</p>
      <p className="mt-2 mb-5 flex-1 text-sm text-muted">{note}</p>
      {children}
    </div>
  );
}

// Plāns: mēneša abonements, gads kā 12 mēnešu kods sev un dāvana draugam.
export function PlusCheckout({ enabled, subscribed = false, signedIn, month, year, gifts }: PlusCheckoutProps) {
  const [months, setMonths] = useState<Months>(3);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const go = (input: CheckoutInput) =>
    start(async () => {
      const res = await startCheckout(input);
      if (res.ok && res.data) window.location.assign(res.data.url);
      else setError(res.error ?? "Maksājums nesākās. Pamēģini vēlreiz.");
    });

  const action = (label: string, input: CheckoutInput, secondary = false) =>
    signedIn ? (
      <Button size="lg" variant={secondary ? "secondary" : "primary"} className="w-full" disabled={pending || !enabled} onClick={() => go(input)}>
        {label}
      </Button>
    ) : (
      <ButtonLink href="/ienakt" size="lg" variant={secondary ? "secondary" : "primary"} className="w-full">
        Ienākt
      </ButtonLink>
    );

  return (
    <div className="space-y-4">
      {signedIn && !enabled && <p className="rounded-[12px] bg-raised p-4 text-sm font-semibold">Pirkt vēl nevar, Stripe nav pieslēgts. Saņemtu dāvanas saiti vari atvērt jau tagad.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        <PlanCard title="Mēnesī" price={month.price} note="Stripe noraksta katru mēnesi, kamēr abonements ir ieslēgts.">
          {subscribed ? <p className="text-center text-sm font-semibold">Abonements jau ir ieslēgts.</p> : action("Ieslēgt", { kind: "plus" })}
        </PlanCard>
        <PlanCard title="Gadā" price={year.price} note={`Viens maksājums, ${year.saving} lētāk nekā 12 mēneši pa vienam. Pēc apmaksas saņemsi saiti, atver to un spied “Paņemt”.`}>
          {action("Ieslēgt uz gadu", { kind: "gift", months: 12 }, true)}
        </PlanCard>
      </div>
      <fieldset id="davana" className="scroll-mt-16 rounded-[20px] bg-surface p-5">
        <legend className="sr-only">Dāvana draugam</legend>
        <p className="mb-3 flex items-center gap-2 font-display text-2xl font-bold">
          <Gift weight="fill" size={22} aria-hidden /> Uzdāvini draugam
        </p>
        <div className="grid grid-cols-3 gap-2">
          {gifts.map((g) => (
            <button
              key={g.months}
              type="button"
              aria-pressed={months === g.months}
              onClick={() => setMonths(g.months)}
              className={cx("min-h-14 rounded-[12px] p-2 text-center", months === g.months ? "bg-plume text-on-color" : "bg-raised hover:bg-line")}
            >
              <span className="block text-sm font-semibold">{MONTH_WORDS[g.months]}</span>
              <span className="text-xs">{g.label}</span>
            </button>
          ))}
        </div>
        <div className="mt-3">{action("Uzdāvināt", { kind: "gift", months }, true)}</div>
        <p className="mt-3 text-sm text-muted">Pēc apmaksas saņemsi saiti. Nosūti to draugam, un viņš spiež “Paņemt”.</p>
      </fieldset>
      {error && (
        <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

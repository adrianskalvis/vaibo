"use client";

import { useState, useTransition } from "react";
import { Gift } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { startCheckout } from "@/lib/actions/plus";
import { cx } from "@/lib/cx";

interface PlusCheckoutProps {
  enabled: boolean;
  monthLabel: string;
  gifts: Array<{ months: 1 | 3 | 12; label: string }>;
}

const MONTH_WORDS: Record<1 | 3 | 12, string> = { 1: "1 mēnesis", 3: "3 mēneši", 12: "12 mēneši" };

export function PlusCheckout({ enabled, monthLabel, gifts }: PlusCheckoutProps) {
  const [months, setMonths] = useState<1 | 3 | 12>(3);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const go = (input: Parameters<typeof startCheckout>[0]) =>
    start(async () => {
      const res = await startCheckout(input);
      if (res.ok && res.data) window.location.assign(res.data.url);
      else setError(res.error ?? "Neizdevās.");
    });

  return (
    <div className="space-y-5">
      <Button size="lg" className="w-full" disabled={pending || !enabled} onClick={() => go({ kind: "plus" })}>
        {monthLabel}
      </Button>
      <fieldset className="rounded-[12px] bg-raised p-4">
        <legend className="sr-only">Dāvana draugam</legend>
        <p className="mb-3 flex items-center gap-2 font-semibold">
          <Gift weight="fill" size={18} aria-hidden /> Uzdāvini draugam
        </p>
        <div className="grid grid-cols-3 gap-2">
          {gifts.map((g) => (
            <button
              key={g.months}
              type="button"
              aria-pressed={months === g.months}
              onClick={() => setMonths(g.months)}
              className={cx("min-h-14 rounded-[12px] p-2 text-center", months === g.months ? "bg-plume text-on-color" : "bg-surface hover:bg-line")}
            >
              <span className="block text-sm font-semibold">{MONTH_WORDS[g.months]}</span>
              <span className="text-xs">{g.label}</span>
            </button>
          ))}
        </div>
        <Button variant="secondary" className="mt-3 w-full" disabled={pending || !enabled} onClick={() => go({ kind: "gift", months })}>
          Nopirkt dāvanas saiti
        </Button>
      </fieldset>
      {!enabled && <p className="text-sm text-muted">Maksājumi vēl nav ieslēgti. Tiklīdz būs Stripe testa atslēga, pogas strādās.</p>}
      {error && (
        <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

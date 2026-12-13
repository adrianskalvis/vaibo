"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { openBillingPortal } from "@/lib/actions/plus";

// Viena poga uz Stripe Customer Portal: atcelt, mainīt karti, lejupielādēt rēķinus.
export function PortalButton() {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const open = () =>
    start(async () => {
      const res = await openBillingPortal();
      if (res.ok && res.data) window.location.assign(res.data.url);
      else setError(res.error ?? "Stripe lapa neatvērās. Pamēģini vēlreiz.");
    });

  return (
    <div className="mb-4 flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:items-center rounded-[20px] bg-surface p-5">
      <p className="flex-1 text-sm">Abonementu atcel, karti nomaini un rēķinus lejupielādē Stripe lapā.</p>
      <Button variant="secondary" className="w-full sm:w-auto" onClick={open} disabled={pending}>
        Pārvaldīt abonementu
      </Button>
      {error && (
        <p className="w-full text-sm text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { redeemGift } from "@/lib/actions/plus";
import { formatLongDate } from "@/lib/format";

export function RedeemGift({ code }: { code: string }) {
  const router = useRouter();
  const [until, setUntil] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (until) {
    return (
      <div role="status">
        <p className="font-display text-2xl font-bold">Gatavs. Vaibo+ tev ir līdz {formatLongDate(until)}.</p>
        <Button className="mt-4 !bg-on-color !text-[var(--plume)]" onClick={() => router.push("/vaibo-plus")}>
          Apskatīt
        </Button>
      </div>
    );
  }
  return (
    <div>
      <Button
        size="lg"
        className="!bg-on-color !text-[var(--plume)]"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const res = await redeemGift(code);
            if (res.ok && res.data) setUntil(res.data.until);
            else setError(res.error ?? "Neizdevās.");
          })
        }
      >
        {pending ? "Paņemu" : "Paņemt"}
      </Button>
      {error && (
        <p className="mt-3 font-semibold" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

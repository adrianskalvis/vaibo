"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Sheet } from "@/components/ui/Sheet";
import { Lock } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { redeemPrize } from "@/lib/actions/prizes";

interface RedeemButtonProps {
  prizeId: string;
  title: string;
  cost: number;
  myXp: number | null;
  soldOut: boolean;
  plusOnly: boolean;
  isPlus: boolean;
}

export function RedeemButton({ prizeId, title, cost, myXp, soldOut, plusOnly, isPlus }: RedeemButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  if (myXp === null) {
    return (
      <Button size="sm" variant="secondary" onClick={() => router.push("/ienakt")}>
        Ienākt
      </Button>
    );
  }
  const short = cost - myXp;
  const xpLeft = myXp - cost;
  const locked = plusOnly && !isPlus;
  const label = soldOut ? "Beigusies" : locked ? "Tikai Vaibo+" : short > 0 ? `Vēl ${short} XP` : "Paņemt balvu";
  const disabled = soldOut || locked || short > 0;

  return (
    <>
      {/* Uz krāsainas kartītes neaktīvā poga abos režīmos ir tumša: gaišajā režīmā bg-raised bija gandrīz balta kā aktīvā (1,22:1). */}
      <Button
        size="sm"
        variant={disabled ? "secondary" : "onColor"}
        className="disabled:bg-[#2a2e55]! disabled:text-[#a9afcf]!"
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        {disabled && <Lock weight="fill" size={16} aria-hidden />}
        {label}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        <div className="space-y-4 pb-4">
          {result?.ok ? (
            <p className="font-display text-xl font-bold" role="status">
              {result.text}
            </p>
          ) : (
            <>
              <p>
                Maksā <span className="font-bold">{cost} XP</span>. Pēc tam tev paliks {xpLeft} XP.
              </p>
              <p className="text-sm text-muted">Adresi pajautās administrators. Profilā mēs to neglabājam.</p>
              {result && (
                <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
                  {result.text}
                </p>
              )}
              <Button
                size="lg"
                className="w-full"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const res = await redeemPrize(prizeId);
                    setResult(res.ok ? { ok: true, text: `Pasūtīts, tev palika ${xpLeft} XP.` } : { ok: false, text: res.error ?? "Neizdevās." });
                    if (res.ok) router.refresh();
                  })
                }
              >
                {pending ? "Pasūtu" : `Paņemt par ${cost} XP`}
              </Button>
            </>
          )}
        </div>
      </Sheet>
    </>
  );
}

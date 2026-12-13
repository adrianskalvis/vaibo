"use client";

import { useState, useTransition } from "react";
import { Flag } from "@phosphor-icons/react";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { fileReport } from "@/lib/actions/report";
import { cx } from "@/lib/cx";

export type ReportTarget = "post" | "comment" | "profile" | "ship" | "message" | "assignment" | "submission" | "club_tag" | "compilo_snippet";

const REASONS = ["Apvainojums vai mobings", "Surogātpasts", "Personīgi dati", "Nepiedienīgs saturs"];

// "Ziņot" pie katra ieraksta. Lietotāji ir nepilngadīgi, tāpēc tas ir vienmēr redzams.
export function ReportButton({ targetType, targetId, className, compact, label = "Ziņot" }: { targetType: ReportTarget; targetId: string; className?: string; compact?: boolean; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className={cx("inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-[8px] px-2 text-xs font-medium text-muted hover:bg-raised hover:text-text md:min-h-9 md:min-w-9", className)}
        aria-label={label}
      >
        <Flag weight="fill" size={14} aria-hidden />
        {!compact && "Ziņot"}
      </button>
      <ReportSheet targetType={targetType} targetId={targetId} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

// Tas pats logs bez pogas: ziņas izvēlne to atver pati.
export function ReportSheet({ targetType, targetId, open, onClose }: { targetType: ReportTarget; targetId: string; open: boolean; onClose: () => void }) {
  const [reason, setReason] = useState(REASONS[0]);
  const [extra, setExtra] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
      <Sheet open={open} onClose={onClose} title="Ziņot administratoriem">
        {done ? (
          <p className="pb-4 font-medium" role="status">
            Paldies. Administrators to apskatīs.
          </p>
        ) : (
          <form
            className="space-y-3 pb-2"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const res = await fileReport({ targetType, targetId, reason: extra ? `${reason}: ${extra}` : reason });
                if (res.ok) setDone(true);
                else setError(res.error ?? "Neizdevās.");
              });
            }}
          >
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm text-muted">Kas nav kārtībā?</legend>
              {REASONS.map((r) => (
                <label key={r} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[12px] bg-raised px-3">
                  <input type="radio" name="reason" checked={reason === r} onChange={() => setReason(r)} className="accent-[var(--kirsis)]" />
                  {r}
                </label>
              ))}
            </fieldset>
            <label className="block text-sm" htmlFor={`extra-${targetId}`}>
              Vairāk informācijas (nav obligāti)
            </label>
            <textarea
              id={`extra-${targetId}`}
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              maxLength={300}
              rows={2}
              className="w-full rounded-[12px] bg-raised p-3 text-sm outline-none focus:ring-2 focus:ring-accent"
            />
            {error && (
              <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
                {error}
              </p>
            )}
            <Button type="submit" variant="danger" size="lg" className="w-full" disabled={pending}>
              Nosūtīt ziņojumu
            </Button>
          </form>
        )}
      </Sheet>
  );
}

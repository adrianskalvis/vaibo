"use client";

import { useEffect, useState, useTransition } from "react";
import { Hash, LockSimple } from "@phosphor-icons/react";
import { Sheet } from "@/components/ui/Sheet";
import { getForwardTargets } from "@/lib/actions/messages";
import { allowedTargets, type ForwardSource, type ForwardTarget } from "@/lib/messages/menu";
import type { ActionResult } from "@/lib/types";

interface ForwardSheetProps {
  open: boolean;
  onClose: () => void;
  source: ForwardSource;
  count: number;
  // Pārsūta uz izvēlēto kanālu. Atgriež rezultātu, lai logs var parādīt kļūdu.
  onForward: (target: ForwardTarget) => Promise<ActionResult<unknown>>;
}

// Kanāla izvēle pārsūtīšanai. Rāda tikai kanālus, kuros lietotājs drīkst rakstīt.
export function ForwardSheet({ open, onClose, source, count, onForward }: ForwardSheetProps) {
  const [targets, setTargets] = useState<ForwardTarget[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!open) return;
    let alive = true;
    void getForwardTargets().then((res) => {
      if (!alive) return;
      if (res.ok) setTargets(res.data ?? []);
      else setError(res.error ?? "Neizdevās ielādēt kanālus.");
    });
    return () => {
      alive = false;
      setDone(null);
      setError(null);
    };
  }, [open]);

  const list = targets ? allowedTargets(targets, source) : [];

  return (
    <Sheet open={open} onClose={onClose} title={count > 1 ? `Pārsūtīt ${count} ziņas` : "Pārsūtīt"}>
      <div className="pb-2">
        {source.isPrivate && <p className="mb-3 text-sm text-muted">Privātas grupas ziņu var pārsūtīt tikai uz šīs grupas kanāliem.</p>}
        {done ? (
          <p className="py-4 font-medium" role="status">
            {done}
          </p>
        ) : targets === null && !error ? (
          <p className="py-4 text-muted">Ielādē kanālus...</p>
        ) : list.length === 0 && !error ? (
          <p className="py-4 text-muted">Nav neviena kanāla, kurā tu vari rakstīt.</p>
        ) : (
          <ul className="max-h-[50vh] space-y-0.5 overflow-y-auto thin-scroll" aria-label="Kanāli">
            {list.map((t) => (
              <li key={t.channelId}>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      setError(null);
                      const res = await onForward(t);
                      if (res.ok) setDone(`Pārsūtīts uz ${t.clubName}, #${t.channelName}.`);
                      else setError(res.error ?? "Pārsūtīt neizdevās.");
                    })
                  }
                  className="flex min-h-11 w-full items-center gap-3 rounded-[12px] px-3 text-left hover:bg-raised disabled:opacity-60"
                >
                  <span className="size-3 shrink-0 rounded-full" style={{ background: `var(--${t.color})` }} aria-hidden />
                  <span className="min-w-0 flex-1 truncate font-medium">{t.clubName}</span>
                  <span className="flex items-center gap-1 text-sm text-muted">
                    {t.isPrivate ? <LockSimple size={14} aria-label="privāta" /> : <Hash size={14} aria-hidden />}
                    {t.channelName}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {error && (
          <p className="mt-2 text-sm text-[var(--kirsis-ink)]" role="alert">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}

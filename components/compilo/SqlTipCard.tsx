"use client";

// Compilo SQL mācību ieteikums (BACKLOG 32): nākamais solis pēc tabulām, kas jau ir datubāzē.
import { Lightbulb } from "@phosphor-icons/react";
import type { SqlTip } from "@/lib/compilo/sql-tips";

export function SqlTipCard({ tip, onUse }: { tip: SqlTip; onUse: (example: string) => void }) {
  return (
    <details className="border-b border-line/50 px-3 py-2 text-sm" data-testid="sql-tip" data-tip={tip.id}>
      <summary className="min-h-11 cursor-pointer content-center font-semibold text-muted md:min-h-9">
        <Lightbulb weight="fill" size={16} aria-hidden className="inline align-[-2px]" /> Ieteikums
      </summary>
      <p className="py-1">{tip.text}</p>
      <pre className="overflow-x-auto rounded-[8px] bg-surface p-2 font-mono text-[13px]">{tip.example}</pre>
      <button type="button" onClick={() => onUse(tip.example)} className="mt-1 min-h-11 rounded-[12px] px-2 text-muted hover:bg-raised hover:text-text md:min-h-9">
        Ielikt redaktorā
      </button>
    </details>
  );
}

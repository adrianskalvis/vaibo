"use client";

import { ArrowBendUpRight, Copy, X } from "@phosphor-icons/react";
import { MAX_FORWARD } from "@/lib/messages/menu";
import { plural } from "@/lib/format";

interface SelectionBarProps {
  count: number;
  onCopy: () => void;
  onForward: () => void;
  onCancel: () => void;
}

// Rakstīšanas lauka vietā, kamēr atzīmē vairākas ziņas.
export function SelectionBar({ count, onCopy, onForward, onCancel }: SelectionBarProps) {
  const btn = "inline-flex min-h-11 items-center gap-2 rounded-[12px] px-3 text-sm font-semibold disabled:opacity-50 md:min-h-9";
  return (
    <div className="flex flex-wrap items-center gap-2 border-t border-line/50 bg-surface px-3 py-2" role="toolbar" aria-label="Atzīmētās ziņas">
      <p className="mr-auto text-sm font-medium" aria-live="polite">
        {count === 0 ? `Atzīmē līdz ${MAX_FORWARD} ziņām` : `${plural(count, "Atzīmēta", "Atzīmētas")} ${count}`}
      </p>
      <button type="button" onClick={onCopy} disabled={count === 0} className={`${btn} bg-raised hover:bg-line`}>
        <Copy size={16} aria-hidden />
        Kopēt
      </button>
      <button type="button" onClick={onForward} disabled={count === 0} className={`${btn} bg-accent text-on-accent hover:brightness-105`}>
        <ArrowBendUpRight size={16} aria-hidden />
        Pārsūtīt
      </button>
      <button type="button" onClick={onCancel} className={`${btn} text-muted hover:bg-raised hover:text-text`} aria-label="Beigt atzīmēt">
        <X size={16} aria-hidden />
        Atcelt
      </button>
    </div>
  );
}

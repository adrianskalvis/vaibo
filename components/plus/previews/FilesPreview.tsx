"use client";

import { useState } from "react";
import { CheckCircle, FileZip, XCircle } from "@phosphor-icons/react";
import { FREE_FILE_MB, PLUS_FILE_MB, fileFits } from "@/lib/plus/perks";

const MAX_SLIDER_MB = 60;

// Faila izmērs: pavelc slīdni un redzi, vai fails iet čatā bez un ar Vaibo+.
export function FilesPreview() {
  const [mb, setMb] = useState(24);
  const rows = [
    { label: "Bez Vaibo+", plus: false, limit: FREE_FILE_MB },
    { label: "Ar Vaibo+", plus: true, limit: PLUS_FILE_MB },
  ];
  return (
    <div>
      <div className="flex items-center gap-3 rounded-[12px] bg-surface p-3">
        <FileZip weight="fill" size={32} className="shrink-0 text-[var(--saule-ink)]" aria-hidden />
        <div className="min-w-0">
          <p className="truncate font-semibold">mana-spele.zip</p>
          <p className="text-sm text-muted">{mb} MB</p>
        </div>
      </div>
      <label className="mt-4 block text-sm font-semibold" htmlFor="plus-file-size">
        Faila izmērs
      </label>
      <input
        id="plus-file-size"
        type="range"
        min={1}
        max={MAX_SLIDER_MB}
        value={mb}
        onChange={(e) => setMb(Number(e.target.value))}
        className="mt-2 h-11 w-full accent-[var(--saule)]"
      />
      <ul className="mt-2 space-y-2" aria-live="polite">
        {rows.map((r) => {
          const ok = fileFits(mb, r.plus);
          return (
            <li key={r.label} className="flex items-center justify-between rounded-[8px] bg-raised px-3 py-2">
              <span>
                {r.label} <span className="text-sm text-muted">(līdz {r.limit} MB)</span>
              </span>
              <span className="flex items-center gap-1 font-semibold">
                {ok ? <CheckCircle weight="fill" className="text-[var(--zale-ink)]" aria-hidden /> : <XCircle weight="fill" className="text-[var(--kirsis-ink)]" aria-hidden />}
                {ok ? "iet" : "par lielu"}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

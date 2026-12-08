"use client";

import { cx } from "@/lib/cx";

interface PlusToggleProps {
  on: boolean;
  onChange: (on: boolean) => void;
  label: string;
  className?: string;
}

// Divas pogas "Bez" un "Ar Vaibo+". Katrs priekšskatījums lieto šo pašu slēdzi.
export function PlusToggle({ on, onChange, label, className }: PlusToggleProps) {
  return (
    <div role="radiogroup" aria-label={label} className={cx("inline-flex rounded-[12px] bg-raised p-1", className)}>
      {[false, true].map((v) => (
        <button
          key={String(v)}
          type="button"
          role="radio"
          aria-checked={on === v}
          onClick={() => onChange(v)}
          className={cx(
            "min-h-11 rounded-[8px] px-4 text-sm font-semibold transition-colors",
            on === v ? "bg-plume text-on-color" : "text-muted hover:text-text",
          )}
        >
          {v ? "Ar Vaibo+" : "Bez Vaibo+"}
        </button>
      ))}
    </div>
  );
}

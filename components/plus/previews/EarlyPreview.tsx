"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { PLUS_EARLY_HOURS, canRegister } from "@/lib/plus/perks";
import { cx } from "@/lib/cx";

const MAX_HOURS = 48;

function hoursLabel(h: number) {
  if (h <= 0) return "Pieteikšanās atvērta visiem";
  return `Līdz atvēršanai visiem: ${h} h`;
}

// Pasākums 24 h agrāk: pavelc laiku un redzi, kad poga "Pieteikties" atveras tev un pārējiem.
export function EarlyPreview() {
  const [hours, setHours] = useState(30);
  const rows = [
    { label: "Ar Vaibo+", plus: true },
    { label: "Bez Vaibo+", plus: false },
  ];
  return (
    <div>
      <p className="font-display text-xl font-bold">Godot vakars, 20 vietas</p>
      <label className="mt-3 block text-sm font-semibold" htmlFor="plus-early-hours">
        {hoursLabel(hours)}
      </label>
      <input
        id="plus-early-hours"
        type="range"
        min={0}
        max={MAX_HOURS}
        value={MAX_HOURS - hours}
        onChange={(e) => setHours(MAX_HOURS - Number(e.target.value))}
        aria-valuetext={hoursLabel(hours)}
        className="mt-2 h-11 w-full accent-[var(--debess)]"
      />
      <ul className="mt-2 space-y-2" aria-live="polite">
        {rows.map((r) => {
          const open = canRegister(hours, r.plus);
          return (
            <li key={r.label} className="flex items-center justify-between gap-3 rounded-[8px] bg-raised px-3 py-2">
              <span>{r.label}</span>
              <motion.span
                key={String(open)}
                initial={{ scale: 0.9 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 500, damping: 20 }}
                className={cx("rounded-[8px] px-3 py-1 text-sm font-semibold", open ? "bg-debess text-on-color" : "bg-surface text-muted")}
              >
                {open ? "Pieteikties" : "Vēl ciet"}
              </motion.span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 text-sm text-muted">Ar Vaibo+ poga tev atveras {PLUS_EARLY_HOURS} h agrāk nekā pārējiem.</p>
    </div>
  );
}

"use client";

import { motion, useReducedMotion } from "motion/react";
import { cx } from "@/lib/cx";

interface SeatMeterProps {
  taken: number;
  seats: number;
  waitlist?: number;
  onColor?: boolean;
  className?: string;
}

// "17/20" un josla, kas pildās plūstoši.
export function SeatMeter({ taken, seats, waitlist = 0, onColor = false, className }: SeatMeterProps) {
  const reduce = useReducedMotion();
  const ratio = seats > 0 ? Math.min(1, taken / seats) : 0;
  const free = Math.max(0, seats - taken);
  const full = free === 0;

  const label = full
    ? waitlist > 0
      ? `Pilns. Rindā ${waitlist}`
      : "Pilns"
    : free <= 3
      ? free === 1
        ? "Palikusi 1 vieta"
        : `Palikušas ${free} vietas`
      : `${free} brīvas vietas`;

  return (
    <div className={cx("w-full", className)}>
      <div className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
        <span className="font-display text-lg font-bold tabular-nums">
          {taken}/{seats}
        </span>
        <span className={cx("font-medium", onColor ? "text-on-color" : full ? "text-[var(--kirsis-ink)]" : "text-muted")}>
          {label}
        </span>
      </div>
      <div
        className={cx("h-2.5 overflow-hidden rounded-full", onColor ? "bg-on-color/15" : "bg-raised")}
        role="meter"
        aria-valuemin={0}
        aria-valuemax={seats}
        aria-valuenow={taken}
        aria-label={`Aizņemtas ${taken} no ${seats} vietām`}
      >
        <motion.div
          className={cx("h-full rounded-full", onColor ? "bg-on-color" : full ? "bg-kirsis" : "bg-accent")}
          // Sākums 0 gan serverī, gan klientā, lai hidratācija sakrīt. Samazinātai kustībai bez animācijas.
          initial={{ width: 0 }}
          animate={{ width: `${ratio * 100}%` }}
          transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 120, damping: 22 }}
        />
      </div>
    </div>
  );
}

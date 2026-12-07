"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Lightning, Fire } from "@phosphor-icons/react";
import { cx } from "@/lib/cx";

// Skaitlis īsi palec, kad mainās.
function Bump({ value }: { value: number }) {
  const reduce = useReducedMotion();
  return (
    <span className="relative inline-flex overflow-hidden tabular-nums">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={value}
          initial={reduce ? false : { y: -10, scale: 1.25 }}
          animate={{ y: 0, scale: 1 }}
          exit={{ y: 10, opacity: 0 }}
          transition={{ type: "spring", stiffness: 500, damping: 22 }}
        >
          {value}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

export function XPChip({ xp, className }: { xp: number; className?: string }) {
  return (
    <span
      className={cx("inline-flex min-h-9 items-center gap-1.5 rounded-[12px] bg-raised px-2.5 text-sm font-semibold", className)}
      title="XP atlikums"
    >
      <Lightning weight="fill" className="text-[var(--saule-ink)]" size={16} aria-hidden />
      <Bump value={xp} />
      <span className="sr-only">XP</span>
      <span aria-hidden className="text-muted">XP</span>
    </span>
  );
}

export function StreakChip({ streak, className }: { streak: number; className?: string }) {
  return (
    <span
      className={cx("inline-flex min-h-9 items-center gap-1.5 rounded-[12px] bg-raised px-2.5 text-sm font-semibold", className)}
      title="Dienu sērija"
    >
      <Fire weight="fill" className={streak > 0 ? "text-[var(--kirsis-ink)]" : "text-muted"} size={16} aria-hidden />
      <Bump value={streak} />
      <span className="sr-only">dienu sērija</span>
    </span>
  );
}

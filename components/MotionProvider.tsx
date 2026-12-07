"use client";

import type { ReactNode } from "react";
import { MotionConfig } from "motion/react";

// prefers-reduced-motion: motion pats izlaiž pārvietošanu un mērogu, caurspīdīgums paliek.
// Komponentēm nav jāzarojas pēc useReducedMotion sākuma stāvoklī, tāpēc servera un klienta HTML sakrīt.
export function MotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

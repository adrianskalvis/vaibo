"use client";

import { useEffect } from "react";

// Atgādinājuma saite ?u=<id> atver sarakstu pie konkrētā uzdevuma.
export function ScrollIntoView({ targetId }: { targetId: string }) {
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.getElementById(targetId)?.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" });
  }, [targetId]);
  return null;
}

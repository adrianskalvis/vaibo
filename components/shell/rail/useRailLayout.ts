"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveRailLayout } from "@/lib/actions/rail";
import type { RailLayout } from "@/lib/rail/layout";

// Vairākas ātras izmaiņas (Alt un bultiņa pēc kārtas) saglabā ar vienu pieprasījumu.
const SAVE_DELAY_MS = 400;
const SAVE_ERROR = "Secība nesaglabājās. Pamēģini vēlreiz.";

// Grupu joslas secība pārlūkā: uzreiz redzama, serverī saglabāta pēc 400 ms.
// Lieto datora josla (ClubRail) un telefona saraksts (MobileRail).
export function useRailLayout(initial: RailLayout) {
  const [layout, setLayout] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const queued = useRef<{ layout: RailLayout; timer: ReturnType<typeof setTimeout> } | null>(null);

  const flush = useCallback(() => {
    const current = queued.current;
    if (!current) return;
    clearTimeout(current.timer);
    queued.current = null;
    saveRailLayout(current.layout)
      .then((result) => !result.ok && setError(result.error ?? SAVE_ERROR))
      .catch(() => setError(SAVE_ERROR));
  }, []);

  const persist = useCallback(
    (next: RailLayout) => {
      setLayout(next);
      setError(null);
      if (queued.current) clearTimeout(queued.current.timer);
      queued.current = { layout: next, timer: setTimeout(flush, SAVE_DELAY_MS) };
    },
    [flush],
  );

  // Aizverot cilni vai pārejot prom, nesaglabāto nosūta uzreiz.
  useEffect(() => {
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      flush();
    };
  }, [flush]);

  return { layout, persist, error };
}

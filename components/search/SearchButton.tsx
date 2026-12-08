"use client";

import { useEffect, useState, type ReactNode } from "react";
import { OPEN_SEARCH_EVENT } from "@/components/search/SearchPalette";

const MAC_PLATFORM = /Mac|iPhone|iPad/i;

// Atver Cmd+K meklēšanu ar klikšķi (joslā un telefona apakšā).
// Platformu nosaka pēc ielādes, lai servera un klienta HTML sakristu.
export function SearchButton({ className, children }: { className?: string; children: ReactNode }) {
  const [shortcut, setShortcut] = useState("Ctrl+K");
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- navigator ir tikai klientā, vērtība jāieliek pēc hidratācijas.
    if (MAC_PLATFORM.test(navigator.platform || navigator.userAgent)) setShortcut("⌘K");
  }, []);
  return (
    <button type="button" aria-label="Meklēt" title={`Meklēt (${shortcut})`} className={className} onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))}>
      {children}
    </button>
  );
}

"use client";
import { useEffect, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// Josla lapas augšā uzreiz pēc klikšķa uz iekšējas saites (punkts 34). Pazūd, kad jaunā adrese ir atvērta.
// Ar prefers-reduced-motion josla stāv uz vietas pilnā platumā (globals.css .nav-progress).
const SHOW_DELAY_MS = 80;
const GIVE_UP_MS = 15_000;

// Next.js Link pārejai pats izsauc preventDefault (React sakne ir document), tāpēc klausītājs ir uz window,
// kas saņem klikšķi pēc React, un skatās tieši uz defaultPrevented. Saite bez preventDefault ir parasta lapas ielāde,
// tur progresu rāda pārlūks. Saites ar aria-haspopup (profila kartīte, UserLink) atver logu, ne lapu.
function isClientNavigation(event: MouseEvent): boolean {
  if (!event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  const anchor = (event.target as Element | null)?.closest?.("a");
  if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download") || anchor.hasAttribute("aria-haspopup")) return false;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return false;
  return url.pathname + url.search !== window.location.pathname + window.location.search;
}

interface Pending {
  from: string;
  // Katram klikšķim savs numurs: otrs klikšķis pirms pārejas beigām atkal palaiž taimerus.
  seq: number;
  shown: boolean;
}

export function NavProgress() {
  const pathname = usePathname();
  const query = useSearchParams().toString();
  const current = query ? `${pathname}?${query}` : pathname;
  const [pending, setPending] = useState<Pending | null>(null);

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (isClientNavigation(event))
        setPending((p) => ({ from: window.location.pathname + window.location.search, seq: (p?.seq ?? 0) + 1, shown: false }));
    };
    window.addEventListener("click", onClick);
    return () => window.removeEventListener("click", onClick);
  }, []);

  const seq = pending?.seq;
  useEffect(() => {
    if (seq === undefined) return;
    const show = window.setTimeout(() => setPending((p) => (p ? { ...p, shown: true } : p)), SHOW_DELAY_MS);
    const giveUp = window.setTimeout(() => setPending(null), GIVE_UP_MS);
    return () => {
      window.clearTimeout(show);
      window.clearTimeout(giveUp);
    };
  }, [seq]);

  // Kad adrese ir mainījusies, pāreja ir pabeigta: stāvokli notīra jau renderēšanas laikā (React "iepriekšējā renderēšana" paņēmiens).
  if (pending && pending.from !== current) {
    setPending(null);
    return null;
  }
  if (!pending?.shown) return null;
  return (
    <div role="progressbar" aria-label="Ielādē lapu" className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]">
      <div className="nav-progress h-full bg-accent" />
    </div>
  );
}

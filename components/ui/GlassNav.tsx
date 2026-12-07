"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cx } from "@/lib/cx";

// Stikla navigācija: caurspīdīga augšā, pēc ritināšanas aizmiglo saturu zem sevis.
export function GlassNav({ children, className }: { children: ReactNode; className?: string }) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cx(
        "sticky top-0 z-40 transition-[background-color,backdrop-filter] duration-300",
        scrolled ? "bg-glass backdrop-blur-xl backdrop-saturate-150" : "bg-transparent",
        className,
      )}
    >
      {children}
    </header>
  );
}

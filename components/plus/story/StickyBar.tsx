"use client";

import { useEffect, useState } from "react";
import { Gift, Sparkle } from "@phosphor-icons/react";
import { buttonClass } from "@/components/ui/Button";
import { cx } from "@/lib/cx";

interface StickyBarProps {
  isPlus: boolean;
  price: string;
}

// Lipīga josla lapas apakšā ar abām pogām. Parādās, kad ievada pogas aiziet no ekrāna,
// lai pirmajā ekrānā pogas nav divreiz. Abas ved uz plāna sadaļu ar īstajām pirkšanas pogām.
export function StickyBar({ isPlus, price }: StickyBarProps) {
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const hero = document.getElementById("plus-hero-actions");
    if (!hero) return;
    const root = hero.closest<HTMLElement>("[data-plus-scroll]");
    const io = new IntersectionObserver(([entry]) => setShown(!entry.isIntersecting && entry.boundingClientRect.top < 0), { root });
    io.observe(hero);
    return () => io.disconnect();
  }, []);

  return (
    <div
      data-testid="plus-sticky"
      data-shown={String(shown)}
      aria-hidden={!shown}
      inert={!shown}
      className={cx(
        "sticky bottom-0 z-20 -mx-3 mt-10 border-t border-line/50 bg-bg px-3 py-3 transition-[transform,opacity] duration-200 md:-mx-6 md:px-6",
        shown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0",
      )}
    >
      <div className="mx-auto flex max-w-5xl items-center gap-2">
        <p className="mr-auto hidden font-semibold md:block">{isPlus ? "Tev Vaibo+ jau ir ieslēgts" : `Vaibo+ par ${price} mēnesī`}</p>
        <a href="#plans" className={buttonClass({ size: "md", className: "flex-1 md:flex-none" })}>
          <Sparkle weight="fill" size={18} aria-hidden /> {isPlus ? "Pagarināt" : "Ieslēgt"}
        </a>
        <a href="#davana" className={buttonClass({ variant: "secondary", size: "md", className: "flex-1 md:flex-none" })}>
          <Gift weight="fill" size={18} aria-hidden /> Uzdāvināt
        </a>
      </div>
    </div>
  );
}

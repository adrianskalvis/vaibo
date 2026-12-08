"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { cx } from "@/lib/cx";

export const PLUS_SECTIONS = [
  { id: "sakums", label: "Sākums" },
  { id: "jaunumi", label: "Jaunumi" },
  { id: "labakais", label: "Labākais" },
  { id: "plans", label: "Plāns" },
  { id: "salidzini", label: "Salīdzini" },
] as const;

// Sadaļu josla augšā. Aktīvā sadaļa ir pasvītrota, pasvītra pārslīd, kad ritini.
export function SectionNav() {
  const [active, setActive] = useState<string>(PLUS_SECTIONS[0].id);
  const listRef = useRef<HTMLUListElement>(null);

  // Telefonā josla ir platāka par ekrānu: aktīvo saiti pabīda redzamā vietā tikai horizontāli.
  useEffect(() => {
    const list = listRef.current;
    const link = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!list || !link) return;
    const left = link.offsetLeft - list.offsetLeft;
    if (left < list.scrollLeft || left + link.offsetWidth > list.scrollLeft + list.clientWidth) {
      list.scrollTo({ left: left - 12, behavior: "smooth" });
    }
  }, [active]);

  useEffect(() => {
    const els = PLUS_SECTIONS.map((s) => document.getElementById(s.id)).filter((el): el is HTMLElement => el !== null);
    const root = els[0]?.closest<HTMLElement>("[data-plus-scroll]") ?? null;
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (hit) setActive(hit.target.id);
      },
      { root, rootMargin: "-20% 0px -70% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <nav aria-label="Vaibo+ sadaļas" className="sticky top-0 z-20 -mx-3 border-b border-line/50 bg-bg px-3 md:-mx-6 md:px-6">
      <ul ref={listRef} className="mx-auto flex max-w-5xl gap-1 overflow-x-auto [scrollbar-width:none]">
        {PLUS_SECTIONS.map((s) => (
          <li key={s.id} className="shrink-0">
            <a
              href={`#${s.id}`}
              aria-current={active === s.id ? "true" : undefined}
              className={cx(
                "relative flex min-h-12 items-center px-3 text-sm font-semibold",
                active === s.id ? "text-text" : "text-muted hover:text-text",
              )}
            >
              {s.label}
              {active === s.id && (
                <motion.span layoutId="plus-nav-line" className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-plume" aria-hidden />
              )}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

"use client";

import { useState } from "react";
import { Sparkle } from "@phosphor-icons/react";
import { LaptopCover, defaultPlacement, type CoverItem } from "@/components/cover/LaptopCover";
import type { Sticker } from "@/lib/types";
import { cx } from "@/lib/cx";

interface PlusPreviewProps {
  username: string;
  cover: CoverItem[];
  holo: Sticker | undefined;
}

// Tavs profils pirms un pēc. Pārslēdz un salīdzini.
export function PlusPreview({ username, cover, holo }: PlusPreviewProps) {
  const [on, setOn] = useState(true);
  const holoItem: CoverItem | null = holo
    ? { sticker_id: `preview-${holo.id}`, ...defaultPlacement(holo, cover.length + 1), x: 74, y: 30, scale: 1.2, z: 99 }
    : null;
  const items = on && holoItem ? [...cover, holoItem] : cover;

  return (
    <section className="rounded-[20px] bg-surface p-5" aria-label="Profils pirms un pēc">
      <div role="radiogroup" aria-label="Skats" className="mb-4 inline-flex rounded-[12px] bg-raised p-1">
        {[false, true].map((v) => (
          <button
            key={String(v)}
            role="radio"
            aria-checked={on === v}
            onClick={() => setOn(v)}
            className={cx("min-h-11 rounded-[8px] px-4 text-sm font-semibold", on === v ? "bg-plume text-on-color" : "text-muted hover:text-text")}
          >
            {v ? "Ar Vaibo+" : "Bez Vaibo+"}
          </button>
        ))}
      </div>
      <LaptopCover items={items} bg={on ? "plume" : "nakts"} label={on ? "Vāks ar Vaibo+" : "Vāks bez Vaibo+"} />
      <div className="mt-4 rounded-[12px] bg-bg p-4">
        <p className="text-sm">
          <span className={cx("font-semibold", on && "text-[var(--plume-ink)]")}>{username}</span>
          {on && <Sparkle weight="fill" size={12} className="ml-1 inline text-[var(--plume-ink)]" aria-label="Vaibo+" />}
          <span className="ml-2 text-xs text-muted">šodien 18:04</span>
        </p>
        <p className="mt-1">kurš nāk uz Godot vakaru?</p>
      </div>
    </section>
  );
}

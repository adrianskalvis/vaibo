"use client";

import { useState } from "react";
import { Sparkle } from "@phosphor-icons/react";
import { COVER_COLORS, LaptopCover, type CoverItem } from "@/components/cover/LaptopCover";
import { COVER_BGS, type CoverBg } from "@/lib/types";
import { cx } from "@/lib/cx";

// Tās pašas divas krāsas pārbauda trigeris guard_plus_cover (migrācija v4).
const PLUS_ONLY: readonly CoverBg[] = ["oglis", "plume"];

const NAMES: Record<CoverBg, string> = {
  nakts: "Nakts",
  oglis: "Ogle",
  zale: "Zāle",
  kirsis: "Ķirsis",
  saule: "Saule",
  debess: "Debess",
  plume: "Plūme",
};

// Vāka fons: izvēlies krāsu, un tavs vāks to uzreiz parāda.
export function CoverPreview({ cover }: { cover: CoverItem[] }) {
  const [bg, setBg] = useState<CoverBg>("plume");
  const plusOnly = PLUS_ONLY.includes(bg);
  return (
    <div>
      <LaptopCover items={cover} bg={bg} label={`Vāks ar fonu ${NAMES[bg]}`} />
      <div role="radiogroup" aria-label="Vāka fons" className="mt-4 flex flex-wrap gap-2">
        {COVER_BGS.map((c) => (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={bg === c}
            aria-label={PLUS_ONLY.includes(c) ? `${NAMES[c]}, tikai ar Vaibo+` : NAMES[c]}
            onClick={() => setBg(c)}
            className={cx(
              "relative size-11 rounded-full transition-transform active:scale-90",
              bg === c ? "ring-2 ring-text ring-offset-2 ring-offset-bg" : "hover:scale-105",
            )}
            style={{ background: COVER_COLORS[c] }}
          >
            {PLUS_ONLY.includes(c) && (
              <Sparkle weight="fill" size={14} className="absolute -top-1 -right-1 rounded-full bg-bg text-[var(--plume-ink)]" aria-hidden />
            )}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted" aria-live="polite">
        {plusOnly ? `${NAMES[bg]} ir tikai ar Vaibo+.` : `${NAMES[bg]} ir visiem.`}
      </p>
    </div>
  );
}

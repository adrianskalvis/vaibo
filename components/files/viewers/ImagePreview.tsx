"use client";

import { useState } from "react";
import { MagnifyingGlassMinus, MagnifyingGlassPlus } from "@phosphor-icons/react";

const ZOOMS = [1, 1.5, 2, 3, 4] as const;

// Attēls ar tuvināšanu: pogas + un -, klikšķis uz attēla pārslēdz starp 1x un 2x. Lielāku attēlu ritina.
export function ImagePreview({ url, fileName, width }: { url: string; fileName: string; width: number | null }) {
  const [step, setStep] = useState(0);
  const zoom = ZOOMS[step];
  const base = width ?? 960;

  return (
    <div className="pb-4">
      <div className="mb-2 flex items-center gap-1">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0}
          aria-label="Attālināt"
          className="grid size-11 place-items-center rounded-[12px] text-muted hover:bg-raised hover:text-text disabled:opacity-40"
        >
          <MagnifyingGlassMinus size={22} weight="fill" />
        </button>
        <span className="w-14 text-center text-sm tabular-nums" aria-live="polite" data-testid="image-zoom">
          {Math.round(zoom * 100)}%
        </span>
        <button
          type="button"
          onClick={() => setStep((s) => Math.min(ZOOMS.length - 1, s + 1))}
          disabled={step === ZOOMS.length - 1}
          aria-label="Tuvināt"
          className="grid size-11 place-items-center rounded-[12px] text-muted hover:bg-raised hover:text-text disabled:opacity-40"
        >
          <MagnifyingGlassPlus size={22} weight="fill" />
        </button>
      </div>
      <div className="thin-scroll max-h-[68dvh] overflow-auto rounded-[12px] bg-raised">
        {/* eslint-disable-next-line @next/next/no-img-element -- parakstīta Supabase saite */}
        <img
          src={url}
          alt={fileName}
          referrerPolicy="no-referrer"
          onClick={() => setStep((s) => (s === 0 ? 2 : 0))}
          className={zoom === 1 ? "mx-auto block max-h-[68dvh] max-w-full cursor-zoom-in object-contain" : "mx-auto block max-w-none cursor-zoom-out"}
          style={zoom === 1 ? undefined : { width: Math.round(base * zoom) }}
        />
      </div>
    </div>
  );
}

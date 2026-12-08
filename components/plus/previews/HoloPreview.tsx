"use client";

import { useState } from "react";
import { PlusToggle } from "@/components/plus/story/PlusToggle";
import { Sticker } from "@/components/ui/Sticker";
import type { Sticker as StickerRow } from "@/lib/types";

// Holo uzlīme: atspīdums seko pirkstam vai pelei (globals.css .holo). Bez Vaibo+ tā pati uzlīme ir parasta.
export function HoloPreview({ sticker }: { sticker: StickerRow | undefined }) {
  const [on, setOn] = useState(true);
  if (!sticker) return <p className="text-muted">Uzlīmes neielādējās. Atjauno lapu.</p>;
  const art = { slug: sticker.slug, name: sticker.name, image_path: sticker.image_path, rarity: on ? ("holo" as const) : ("parasta" as const) };
  return (
    <div>
      <PlusToggle on={on} onChange={setOn} label="Uzlīmes veids" />
      <div className="mt-4 flex min-h-56 items-center justify-center rounded-[12px] bg-surface" data-testid="holo-stage">
        <Sticker key={String(on)} sticker={art} size={168} draggable />
      </div>
      <p className="mt-3 text-sm text-muted">{on ? "Velc uzlīmi un skaties, kā mainās krāsas." : "Parasta uzlīme, bez atspīduma."}</p>
    </div>
  );
}

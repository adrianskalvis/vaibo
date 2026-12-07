"use client";

import type { Sticker } from "@/lib/types";

// Savas uzlīmes režģī: ziņai vai reakcijai.
export function StickerGrid({ stickers, onPick }: { stickers: Sticker[]; onPick: (id: string) => void }) {
  if (stickers.length === 0) {
    return <p className="pb-4 text-sm text-muted">Tev vēl nav uzlīmju. Izpildi šodienas uzdevumu vai uztaisi projektu.</p>;
  }
  return (
    <div className="grid grid-cols-4 gap-2 pb-4">
      {stickers.map((s) => (
        <button key={s.id} onClick={() => onPick(s.id)} className="grid aspect-square place-items-center rounded-[12px] bg-raised p-2 hover:bg-line" aria-label={s.name}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.image_path} alt="" width={64} height={64} className="sticker-shadow size-full" />
        </button>
      ))}
    </div>
  );
}

"use client";

import { X } from "@phosphor-icons/react";
import { gifBox, gifSrc, type Gif } from "@/lib/gif";

// Izvēlētais GIF formā pirms nosūtīšanas, ar pogu "Noņemt GIF".
export function GifAttachment({ gif, onRemove }: { gif: Gif; onRemove: () => void }) {
  const box = gifBox(gif);
  const scale = 0.6;
  return (
    <div className="relative inline-block">
      {/* eslint-disable-next-line @next/next/no-img-element -- GIPHY sīktēls */}
      <img
        src={gifSrc(gif.id, "thumb")}
        alt={gif.title || "GIF"}
        width={Math.round(box.width * scale)}
        height={Math.round(box.height * scale)}
        referrerPolicy="no-referrer"
        className="rounded-[8px] bg-raised object-cover"
      />
      <button
        type="button"
        onClick={onRemove}
        className="group absolute -top-3 -right-3 grid size-11 place-items-center"
        aria-label="Noņemt GIF"
      >
        {/* Redzamais aplis 32 px, pieskāriena laukums 44 px. */}
        <span className="grid size-8 place-items-center rounded-full bg-raised text-text shadow-[var(--shadow-float)] group-hover:bg-line">
          <X size={14} weight="bold" />
        </span>
      </button>
    </div>
  );
}

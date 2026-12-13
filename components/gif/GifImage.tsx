"use client";

import { useEffect, useState } from "react";
import { afterLoad } from "@/lib/after-load";
import { gifBox, gifSrc, type Gif } from "@/lib/gif";
import { cx } from "@/lib/cx";

// GIF ziņā, tēmā vai atbildē. Ar prefers-reduced-motion rāda nekustīgu kadru.
// Kustīgais GIF (līdz 1 MB) ielādējas pēc lapas. Līdz tam redz nekustīgu kadru (~30 KB) tajā pašā izmērā,
// lai telefonā GIF nedala tīklu ar pirmo lapas attēlu (punkts 34).
export function GifImage({ gif, className, eager = false }: { gif: Gif; className?: string; eager?: boolean }) {
  const box = gifBox(gif);
  const [animated, setAnimated] = useState(false);
  useEffect(() => afterLoad(() => setAnimated(true)), []);
  const still = gifSrc(gif.id, "still");
  return (
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet={still} />
      {/* Parasts img: GIPHY jau dod gatavu izmēru, Next attēlu optimizācija GIF animāciju sabojātu. */}
      <img
        src={animated ? gifSrc(gif.id, "message") : still}
        alt={gif.title || "GIF"}
        width={box.width}
        height={box.height}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        decoding="async"
        referrerPolicy="no-referrer"
        className={cx("mt-1 block max-w-full rounded-[12px] bg-raised object-cover", className)}
        style={{ aspectRatio: `${box.width} / ${box.height}` }}
      />
    </picture>
  );
}

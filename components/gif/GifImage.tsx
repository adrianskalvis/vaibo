"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { afterLoad } from "@/lib/after-load";
import { gifBox, gifSrc, type Gif } from "@/lib/gif";
import { cx } from "@/lib/cx";

// GIF ziņā, tēmā vai atbildē. Ar prefers-reduced-motion rāda nekustīgu kadru.
// GIF fāzes (punkts 34): līdz lapas `load` pelēks laukums tajā pašā izmērā, tad nekustīgs kadrs (~30 KB),
// tad kustīgais GIF (līdz 1 MB) ANIMATE_DELAY_MS vēlāk un tikai tad, kad GIF ir ekrānā.
// Lēnā tīklā GIF citādi dalīja joslu ar pirmo ziņas attēlu, un telefonā tas parādījās sekundes vēlāk.
const ANIMATE_DELAY_MS = 1500;

type GifPhase = "blank" | "still" | "animated";

// `eager`: nekustīgais kadrs jau servera HTML (piemēram, viesis vai lapa bez JS).
function useGifPhase(ref: RefObject<HTMLImageElement | null>, eager: boolean): GifPhase {
  const [phase, setPhase] = useState<GifPhase>(eager ? "still" : "blank");
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let timer: number | null = null;
    let observer: IntersectionObserver | null = null;
    const cancelLoad = afterLoad(() => {
      setPhase("still");
      timer = window.setTimeout(() => {
        observer = new IntersectionObserver((entries) => {
          if (!entries.some((e) => e.isIntersecting)) return;
          setPhase("animated");
          observer?.disconnect();
        });
        observer.observe(el);
      }, ANIMATE_DELAY_MS);
    });
    return () => {
      cancelLoad();
      if (timer !== null) window.clearTimeout(timer);
      observer?.disconnect();
    };
  }, [ref]);
  return phase;
}

export function GifImage({ gif, className, eager = false }: { gif: Gif; className?: string; eager?: boolean }) {
  const box = gifBox(gif);
  const ref = useRef<HTMLImageElement>(null);
  const phase = useGifPhase(ref, eager);
  const still = gifSrc(gif.id, "still");
  const src = phase === "animated" ? gifSrc(gif.id, "message") : phase === "still" ? still : undefined;
  return (
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet={still} />
      {/* Parasts img: GIPHY jau dod gatavu izmēru, Next attēlu optimizācija GIF animāciju sabojātu. */}
      <img
        ref={ref}
        src={src}
        alt={gif.title || "GIF"}
        width={box.width}
        height={box.height}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        decoding="async"
        referrerPolicy="no-referrer"
        className={cx("mt-1 block max-w-full rounded-[12px] bg-raised object-cover", !src && "text-transparent", className)}
        style={{ aspectRatio: `${box.width} / ${box.height}` }}
      />
    </picture>
  );
}

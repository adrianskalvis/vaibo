import { gifBox, gifSrc, type Gif } from "@/lib/gif";
import { cx } from "@/lib/cx";

// GIF ziņā, tēmā vai atbildē. Ar prefers-reduced-motion rāda nekustīgu kadru.
export function GifImage({ gif, className, eager = false }: { gif: Gif; className?: string; eager?: boolean }) {
  const box = gifBox(gif);
  return (
    <picture>
      <source media="(prefers-reduced-motion: reduce)" srcSet={gifSrc(gif.id, "still")} />
      {/* Parasts img: GIPHY jau dod gatavu izmēru, Next attēlu optimizācija GIF animāciju sabojātu. */}
      <img
        src={gifSrc(gif.id, "message")}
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

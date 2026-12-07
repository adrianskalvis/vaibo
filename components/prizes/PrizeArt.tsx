import { cx } from "@/lib/cx";

// Balvas priekšmets: plakans zīmējums pēc nosaukuma. Bez fotogrāfijām un pārejām.
export function PrizeArt({ title, className }: { title: string; className?: string }) {
  const t = title.toLowerCase();
  const kind = t.includes("hūdij") || t.includes("kapuc")
    ? "hoodie"
    : t.includes("uzlīm")
      ? "stickers"
      : t.includes("vaibo+")
        ? "plus"
        : t.includes("tastat") || t.includes("taustiņ")
          ? "keys"
          : t.includes("arduino")
            ? "board"
            : "ticket";
  return (
    <svg viewBox="0 0 160 110" className={cx("w-full", className)} aria-hidden>
      <g fill="none" stroke="#0e1020" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round">
        {kind === "hoodie" && (
          <>
            <path d="M52 22 L30 34 L14 70 L30 76 L38 58 L38 100 L122 100 L122 58 L130 76 L146 70 L130 34 L108 22 Q80 44 52 22 Z" fill="#f4f5fb" />
            <path d="M62 24 Q80 50 98 24" />
            <path d="M58 78 L102 78" />
          </>
        )}
        {kind === "stickers" && (
          <>
            <rect x="34" y="22" width="56" height="56" rx="12" transform="rotate(-10 62 50)" fill="#f4f5fb" />
            <circle cx="104" cy="62" r="28" fill="#f4f5fb" />
            <path d="M94 62 l8 8 l14 -16" />
            <path d="M48 44 h26 M48 56 h18" transform="rotate(-10 62 50)" />
          </>
        )}
        {kind === "plus" && (
          <>
            <rect x="30" y="18" width="100" height="74" rx="14" fill="#f4f5fb" />
            <path d="M80 36 v38 M61 55 h38" strokeWidth="9" />
          </>
        )}
        {kind === "keys" && (
          <>
            {[0, 1, 2].map((r) =>
              [0, 1, 2, 3].map((c) => <rect key={`${r}${c}`} x={22 + c * 30} y={18 + r * 28} width="24" height="22" rx="5" fill="#f4f5fb" />),
            )}
          </>
        )}
        {kind === "board" && (
          <>
            <rect x="22" y="24" width="116" height="66" rx="8" fill="#f4f5fb" />
            <rect x="58" y="44" width="30" height="24" rx="3" fill="#0e1020" />
            <path d="M34 34 h80 M34 80 h20 M108 80 h18" />
          </>
        )}
        {kind === "ticket" && (
          <>
            <path d="M24 30 h112 v16 a10 10 0 0 0 0 20 v16 h-112 v-16 a10 10 0 0 0 0 -20 Z" fill="#f4f5fb" />
            <path d="M100 32 v48" strokeDasharray="6 7" />
          </>
        )}
      </g>
    </svg>
  );
}

"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { motion, useReducedMotion } from "motion/react";
import { stickerSrc, tiltFor, type StickerArt } from "@/components/ui/Sticker";
import type { CoverBg } from "@/lib/types";
import { cx } from "@/lib/cx";

export interface CoverItem {
  sticker_id: string;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  z: number;
  art: StickerArt;
}

export const COVER_COLORS: Record<CoverBg, string> = {
  nakts: "#2a2e55",
  oglis: "#24252b",
  zale: "var(--zale)",
  kirsis: "var(--kirsis)",
  saule: "var(--saule)",
  debess: "var(--debess)",
  plume: "var(--plume)",
};

// Uzlīmes izmērs ir daļa no vāka platuma, lai vāks izskatās vienādi 390 px un 1440 px.
const STICKER_RATIO = 0.2;

interface LaptopCoverProps {
  items: CoverItem[];
  bg: CoverBg;
  editable?: boolean;
  selected?: string | null;
  onSelect?: (id: string | null) => void;
  onMove?: (id: string, x: number, y: number) => void;
  dropIn?: boolean;
  className?: string;
  label?: string;
}

// Klēpjdatora vāks. Rediģējot uzlīmes velk, un tās pielīp tur, kur atlaid.
export function LaptopCover({ items, bg, editable, selected, onSelect, onMove, dropIn, className, label }: LaptopCoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);

  const size = Math.max(40, width * STICKER_RATIO);

  return (
    <div
      ref={ref}
      role={editable ? "application" : "img"}
      aria-label={label ?? "Klēpjdatora vāks ar uzlīmēm"}
      onPointerDown={(e) => editable && e.target === ref.current && onSelect?.(null)}
      className={cx("relative aspect-[16/10] w-full touch-none overflow-hidden rounded-[20px]", className)}
      style={{ background: COVER_COLORS[bg] }}
    >
      {/* vāka vidus iespiedums, bez logotipa */}
      <span className="pointer-events-none absolute top-1/2 left-1/2 size-[9%] -translate-1/2 rounded-full bg-black/10" aria-hidden />
      {items
        .slice()
        .sort((a, b) => a.z - b.z)
        .map((item, i) => (
          <motion.div
            key={`${item.sticker_id}:${item.x.toFixed(2)}:${item.y.toFixed(2)}`}
            data-sticker={item.art.slug}
            className={cx("sticker-shadow absolute", editable && "cursor-grab active:cursor-grabbing", item.art.rarity === "holo" && "holo")}
            style={
              {
                left: `${item.x}%`,
                top: `${item.y}%`,
                width: size * item.scale,
                height: size * item.scale,
                marginLeft: (-size * item.scale) / 2,
                marginTop: (-size * item.scale) / 2,
                zIndex: item.z + 1,
                "--holo-mask": `url(${stickerSrc(item.art)})`,
              } as CSSProperties
            }
            initial={dropIn && !reduce ? { y: -260, opacity: 0, rotate: item.rotation - 30, scale: 1.4 } : false}
            animate={{ y: 0, opacity: 1, rotate: item.rotation, scale: 1 }}
            transition={{ type: "spring", stiffness: 260, damping: 18, delay: dropIn ? 0.15 + i * 0.12 : 0 }}
            whileHover={editable && !reduce ? { scale: 1.06, rotate: item.rotation + 4 } : undefined}
            whileDrag={reduce ? undefined : { scale: 1.12 }}
            drag={editable}
            dragMomentum={false}
            dragConstraints={ref}
            dragElastic={0.1}
            onPointerDown={() => editable && onSelect?.(item.sticker_id)}
            onDragEnd={(e) => {
              const cover = ref.current?.getBoundingClientRect();
              const el = (e.target as HTMLElement).closest("[data-sticker]")?.getBoundingClientRect();
              if (!cover || !el) return;
              const x = ((el.left + el.width / 2 - cover.left) / cover.width) * 100;
              const y = ((el.top + el.height / 2 - cover.top) / cover.height) * 100;
              onMove?.(item.sticker_id, Math.min(96, Math.max(4, x)), Math.min(94, Math.max(6, y)));
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={stickerSrc(item.art)} alt={item.art.name} draggable={false} className="size-full select-none" />
            {editable && selected === item.sticker_id && (
              <span className="pointer-events-none absolute -inset-1.5 rounded-[12px] ring-2 ring-white/80" aria-hidden />
            )}
          </motion.div>
        ))}
    </div>
  );
}

// Jaunas uzlīmes nokrīt netālu no centra, katra nedaudz citur.
const SPOTS: Array<[number, number]> = [
  [50, 50],
  [30, 35],
  [70, 62],
  [28, 70],
  [72, 30],
  [50, 25],
];

export function defaultPlacement(art: StickerArt, index: number): Omit<CoverItem, "sticker_id"> {
  const [x, y] = SPOTS[index % SPOTS.length];
  return { x, y, rotation: tiltFor(art.slug), scale: 1, z: index, art };
}

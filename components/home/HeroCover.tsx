"use client";

import { useRef, type CSSProperties, type ReactNode } from "react";
import { motion } from "motion/react";
import { Sticker, tiltFor, type StickerArt } from "@/components/ui/Sticker";

// Vietas procentos. Platā ekrānā ap virsrakstu, 390 px tikai augšā un apakšā, lai uzlīmes neaizsedz tekstu.
const SPOTS: Array<{ x: number; y: number; mx: number; my: number; size: number }> = [
  { x: 8, y: 16, mx: 14, my: 9, size: 118 },
  { x: 80, y: 12, mx: 84, my: 8, size: 132 },
  { x: 88, y: 46, mx: 50, my: 7, size: 104 },
  { x: 6, y: 58, mx: 16, my: 84, size: 112 },
  { x: 70, y: 74, mx: 84, my: 88, size: 126 },
  { x: 22, y: 80, mx: 50, my: 91, size: 98 },
  { x: 46, y: 8, mx: 32, my: 17, size: 92 },
  { x: 92, y: 82, mx: 68, my: 17, size: 88 },
  { x: 36, y: 88, mx: 34, my: 80, size: 84 },
];

interface HeroCoverProps {
  stickers: StickerArt[];
  children: ReactNode;
}

// Pirmais ekrāns: tumšs vāks, uzlīmes uzkrīt viena pēc otras un ir velkamas.
export function HeroCover({ stickers, children }: HeroCoverProps) {
  const ref = useRef<HTMLElement>(null);
  const list = stickers.slice(0, SPOTS.length);

  return (
    <section ref={ref} className="cover-dark relative isolate flex min-h-dvh items-center justify-center overflow-hidden bg-bg px-5" aria-label="Vaibo">
      <div className="relative z-10 max-w-3xl text-center">{children}</div>
      {list.map((s, i) => {
        const spot = SPOTS[i];
        return (
          <motion.div
            key={s.slug}
            className="absolute top-[var(--my)] left-[var(--mx)] z-20 max-md:scale-[0.58] md:top-[var(--y)] md:left-[var(--x)]"
            style={
              {
                "--x": `${spot.x}%`,
                "--y": `${spot.y}%`,
                "--mx": `${spot.mx}%`,
                "--my": `${spot.my}%`,
                marginLeft: -spot.size / 2,
                marginTop: -spot.size / 2,
              } as CSSProperties
            }
            initial={{ y: -320, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 240, damping: 17, delay: 0.25 + i * 0.11 }}
          >
            <Sticker sticker={s} size={spot.size} rotation={tiltFor(s.slug)} draggable dragConstraints={ref} />
          </motion.div>
        );
      })}
    </section>
  );
}

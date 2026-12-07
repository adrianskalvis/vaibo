"use client";

import { useRef, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Sticker, tiltFor, type StickerArt } from "@/components/ui/Sticker";

// Vietas procentos ap virsrakstu, lai uzlīmes neaizsedz pogu.
const SPOTS: Array<{ x: number; y: number; size: number }> = [
  { x: 8, y: 16, size: 118 },
  { x: 80, y: 12, size: 132 },
  { x: 88, y: 46, size: 104 },
  { x: 6, y: 58, size: 112 },
  { x: 70, y: 74, size: 126 },
  { x: 22, y: 80, size: 98 },
  { x: 46, y: 8, size: 92 },
  { x: 92, y: 82, size: 88 },
  { x: 36, y: 88, size: 84 },
];

interface HeroCoverProps {
  stickers: StickerArt[];
  children: ReactNode;
}

// Pirmais ekrāns: tumšs vāks, uzlīmes uzkrīt viena pēc otras un ir velkamas.
export function HeroCover({ stickers, children }: HeroCoverProps) {
  const ref = useRef<HTMLElement>(null);
  const reduce = useReducedMotion();
  const list = stickers.slice(0, SPOTS.length);

  return (
    <section ref={ref} className="relative isolate flex min-h-dvh items-center justify-center overflow-hidden bg-bg px-5" aria-label="Vaibo">
      <div className="relative z-10 max-w-3xl text-center">{children}</div>
      {list.map((s, i) => {
        const spot = SPOTS[i];
        return (
          <motion.div
            key={s.slug}
            className="absolute z-20 max-md:scale-[0.62]"
            style={{ left: `${spot.x}%`, top: `${spot.y}%`, marginLeft: -spot.size / 2, marginTop: -spot.size / 2 }}
            initial={reduce ? false : { y: -320, opacity: 0 }}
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

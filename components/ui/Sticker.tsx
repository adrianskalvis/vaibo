"use client";

import { motion, useReducedMotion } from "motion/react";
import { useRef, type CSSProperties, type PointerEvent } from "react";
import { cx } from "@/lib/cx";
import { stickerSrc, tiltFor, type StickerArt } from "@/lib/stickers";

export { stickerSrc, tiltFor, type StickerArt };

interface StickerProps {
  sticker: StickerArt;
  size?: number;
  rotation?: number;
  draggable?: boolean;
  className?: string;
  style?: CSSProperties;
  onDragEnd?: (point: { x: number; y: number }) => void;
  dragConstraints?: React.RefObject<HTMLElement | null>;
}

export function Sticker({
  sticker,
  size = 96,
  rotation,
  draggable = false,
  className,
  style,
  onDragEnd,
  dragConstraints,
}: StickerProps) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const rot = rotation ?? tiltFor(sticker.slug);
  const src = stickerSrc(sticker);
  const holo = sticker.rarity === "holo";

  // Holo atspīdums seko kursora leņķim pret uzlīmes centru.
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!holo || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    const angle = Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2));
    ref.current.style.setProperty("--holo-angle", `${Math.round((angle * 180) / Math.PI)}deg`);
  };

  return (
    <motion.div
      ref={ref}
      className={cx(
        "sticker-shadow relative touch-none",
        holo && "holo",
        draggable ? "cursor-grab active:cursor-grabbing" : "",
        className,
      )}
      style={
        {
          width: size,
          height: size,
          rotate: rot,
          "--holo-mask": `url(${src})`,
          ...style,
        } as CSSProperties
      }
      onPointerMove={onMove}
      whileHover={reduce ? undefined : { y: -6, rotate: rot + 5, scale: 1.05 }}
      whileDrag={reduce ? undefined : { scale: 1.12, rotate: rot - 4, zIndex: 50 }}
      transition={{ type: "spring", stiffness: 380, damping: 18 }}
      drag={draggable}
      dragMomentum={false}
      dragElastic={0.18}
      dragConstraints={dragConstraints}
      onDragEnd={(_, info) => onDragEnd?.(info.point)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={sticker.name} width={size} height={size} draggable={false} className="size-full select-none" />
    </motion.div>
  );
}

"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { PlusToggle } from "@/components/plus/story/PlusToggle";

// Kustīgs avatārs: pieskaries, un ar Vaibo+ tas pakustas. Bez Vaibo+ tas stāv.
export function AvatarPreview({ username }: { username: string }) {
  const [on, setOn] = useState(true);
  const [taps, setTaps] = useState(0);
  return (
    <div className="text-center">
      <PlusToggle on={on} onChange={setOn} label="Avatāra veids" />
      <div className="mt-5 flex flex-col items-center gap-3">
        <motion.button
          type="button"
          aria-label="Pieskarties avatāram"
          onClick={() => setTaps((t) => t + 1)}
          key={`${on}-${taps}`}
          animate={on && taps > 0 ? { rotate: [0, -12, 10, -6, 0], scale: [1, 1.12, 1] } : { rotate: 0, scale: 1 }}
          transition={{ duration: 0.6 }}
          className="relative size-28 overflow-hidden rounded-full bg-raised p-4"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/stickers/austinas.svg" alt="" className="size-full" draggable={false} />
        </motion.button>
        <p className="font-semibold">{username}</p>
        <p className="text-sm text-muted" aria-live="polite">
          {!on ? "Bez Vaibo+ avatārs stāv uz vietas." : taps === 0 ? "Pieskaries avatāram, un tas pakustēsies." : "Pieskaries vēlreiz."}
        </p>
      </div>
    </div>
  );
}

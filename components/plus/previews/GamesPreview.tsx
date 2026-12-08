"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { GameController, Lock } from "@phosphor-icons/react";
import { PlusToggle } from "@/components/plus/story/PlusToggle";
import { Button } from "@/components/ui/Button";
import { FREE_GAME_SLOTS, PLUS_GAME_SLOTS } from "@/lib/plus/perks";
import { cx } from "@/lib/cx";

// Spēļu vietas: publicē spēles, līdz vietas beidzas. Bez Vaibo+ ir 3, ar Vaibo+ 10.
export function GamesPreview() {
  const [on, setOn] = useState(true);
  const [published, setPublished] = useState(2);
  const limit = on ? PLUS_GAME_SLOTS : FREE_GAME_SLOTS;
  const shown = Math.min(published, limit);
  const full = shown >= limit;
  return (
    <div>
      <PlusToggle on={on} onChange={setOn} label="Spēļu vietas" />
      <ul className="mt-4 grid grid-cols-5 gap-2" aria-label={`${shown} no ${limit} vietām aizņemtas`}>
        {Array.from({ length: PLUS_GAME_SLOTS }, (_, i) => {
          const locked = i >= limit;
          const filled = i < shown;
          return (
            <li
              key={i}
              className={cx(
                "flex aspect-square items-center justify-center rounded-[8px]",
                filled ? "bg-zale text-on-color" : locked ? "bg-surface text-muted" : "bg-raised",
              )}
            >
              {filled && (
                <motion.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 500, damping: 16 }}>
                  <GameController weight="fill" size={22} aria-hidden />
                </motion.span>
              )}
              {locked && <Lock weight="fill" size={16} aria-hidden />}
            </li>
          );
        })}
      </ul>
      <div className="mt-3 flex gap-2">
        <Button onClick={() => setPublished(shown + 1)} disabled={full}>
          Publicēt spēli
        </Button>
        <Button variant="secondary" onClick={() => setPublished(0)} disabled={shown === 0}>
          Sākt no jauna
        </Button>
      </div>
      <p className="mt-3 text-sm text-muted" aria-live="polite">
        {full ? `Visas ${limit} vietas aizņemtas.` : `Publicētas ${shown} no ${limit}.`}
      </p>
    </div>
  );
}

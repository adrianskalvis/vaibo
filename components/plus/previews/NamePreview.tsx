"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { Sparkle } from "@phosphor-icons/react";
import { PlusToggle } from "@/components/plus/story/PlusToggle";
import { Avatar } from "@/components/ui/Avatar";
import { cx } from "@/lib/cx";

const OTHERS = [
  { name: "liene_k", text: "kurš nāk uz Godot vakaru?" },
  { name: "rihards", text: "es, ja paspēšu uzlikt savu spēli" },
];

// Vārda krāsa čatā: tavs vārds starp citiem, pārslēdz bez un ar.
export function NamePreview({ username }: { username: string }) {
  const [on, setOn] = useState(true);
  const lines = [...OTHERS, { name: username, text: "es arī, paņemšu kafiju" }];
  return (
    <div>
      <PlusToggle on={on} onChange={setOn} label="Vārda krāsa" className="mb-4" />
      <ul className="space-y-3">
        {lines.map((l) => {
          const mine = l.name === username;
          return (
            <li key={l.name} className="flex gap-3">
              <Avatar name={l.name} size={36} />
              <div className="min-w-0">
                <p className="text-sm">
                  <motion.span
                    key={mine ? String(on) : "x"}
                    initial={mine ? { y: -4 } : false}
                    animate={{ y: 0 }}
                    transition={{ type: "spring", stiffness: 500, damping: 18 }}
                    data-testid={mine ? "plus-my-name" : undefined}
                    data-plus={mine ? String(on) : undefined}
                    className={cx("inline-block font-semibold", mine && on && "text-[var(--plume-ink)]")}
                  >
                    {l.name}
                  </motion.span>
                  {mine && on && <Sparkle weight="fill" size={12} className="ml-1 inline text-[var(--plume-ink)]" aria-label="Vaibo+" />}
                  <span className="ml-2 text-xs text-muted">šodien 18:04</span>
                </p>
                <p>{l.text}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

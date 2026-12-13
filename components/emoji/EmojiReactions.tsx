"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { SmileyWink } from "@phosphor-icons/react";
import { EmojiSheet } from "@/components/emoji/EmojiPicker";
import { toggleEmojiReaction } from "@/lib/actions/reactions";
import { cx } from "@/lib/cx";

export interface ReactionCount {
  emoji: string;
  n: number;
  mine: boolean;
  // Raksts vēl iet uz serveri. Poga ar aria-busy, lai pārlāde to nepārtrauc nemanot (e2e gaida aria-busy="false").
  pending?: boolean;
}

// Telefonā vismaz 36 px pieskārienam, datorā 32 px kā uzlīmju reakcijām.
const chipClass = "inline-flex min-h-9 min-w-9 items-center justify-center gap-1 rounded-[8px] px-1.5 text-xs font-semibold md:min-h-8";

// Viena emoji ar skaitu. Skaitlis palec, kad mainās (DIZAINS.md "Kustība").
export function EmojiChip({ emoji, n, mine, pending = false, onToggle }: ReactionCount & { onToggle?: () => void }) {
  const body = (
    <>
      <span className="text-xl leading-none" aria-hidden>
        {emoji}
      </span>
      <motion.span key={n} initial={{ y: -6 }} animate={{ y: 0 }}>
        {n}
      </motion.span>
    </>
  );
  if (!onToggle) {
    return (
      <span className={cx(chipClass, "bg-raised text-muted")} aria-label={`${emoji}: ${n}`} role="img">
        {body}
      </span>
    );
  }
  return (
    <motion.button
      type="button"
      onClick={onToggle}
      whileTap={{ scale: 0.85 }}
      className={cx(chipClass, mine ? "bg-raised text-text ring-2 ring-accent" : "bg-raised text-muted hover:text-text")}
      aria-label={`${emoji}: ${n}`}
      aria-pressed={mine}
      aria-busy={pending}
    >
      {body}
    </motion.button>
  );
}

// Pagaidu ID ("tmp-") ir optimistiskai reakcijai, kamēr serveris vēl nav atbildējis.
export const PENDING_ID_PREFIX = "tmp-";

// Saskaita atsevišķas reakcijas pa emoji, pirmā pievienotā pirmā.
export function countEmoji(rows: Array<{ emoji: string; user_id: string; id?: string }>, meId?: string): ReactionCount[] {
  const map = new Map<string, ReactionCount>();
  for (const r of rows) {
    const c = map.get(r.emoji) ?? { emoji: r.emoji, n: 0, mine: false, pending: false };
    const pending = c.pending || Boolean(r.id?.startsWith(PENDING_ID_PREFIX));
    map.set(r.emoji, { ...c, n: c.n + 1, mine: c.mine || r.user_id === meId, pending });
  }
  return [...map.values()];
}

function applyToggle(list: ReactionCount[], emoji: string): ReactionCount[] {
  const found = list.find((c) => c.emoji === emoji);
  if (!found) return [...list, { emoji, n: 1, mine: true }];
  return list
    .map((c) => (c.emoji === emoji ? { ...c, n: c.n + (c.mine ? -1 : 1), mine: !c.mine } : c))
    .filter((c) => c.n > 0);
}

interface EmojiReactionsProps {
  kind: "post" | "comment";
  targetId: string;
  initial: ReactionCount[];
  canReact: boolean;
}

// Emoji reakcijas foruma tēmai vai atbildei. Viesis redz skaitus, biedrs spiež un pievieno.
export function EmojiReactions({ kind, targetId, initial, canReact }: EmojiReactionsProps) {
  const [counts, setCounts] = useState(initial);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [inFlight, setInFlight] = useState<readonly string[]>([]);

  const toggle = (emoji: string) => {
    const before = counts;
    setCounts(applyToggle(counts, emoji));
    setError(null);
    setInFlight((prev) => [...prev, emoji]);
    void toggleEmojiReaction({ kind, targetId, emoji }).then((res) => {
      setInFlight((prev) => {
        const at = prev.indexOf(emoji);
        return at < 0 ? prev : [...prev.slice(0, at), ...prev.slice(at + 1)];
      });
      if (res.ok) return;
      setCounts(before);
      setError(res.error ?? "Reakcija neaizgāja. Pamēģini vēlreiz.");
    });
  };

  if (!canReact && counts.length === 0) return null;

  return (
    <div className="mt-3">
      <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Reakcijas">
        {counts.map((c) => (
          <EmojiChip key={c.emoji} {...c} pending={inFlight.includes(c.emoji)} onToggle={canReact ? () => toggle(c.emoji) : undefined} />
        ))}
        {canReact && (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex min-h-9 min-w-9 items-center justify-center gap-1 rounded-[8px] px-2 text-xs font-medium text-muted hover:bg-raised hover:text-text md:min-h-8"
            aria-label="Reakcija ar emoji"
          >
            <SmileyWink size={16} weight="fill" aria-hidden />
            {counts.length === 0 && "Reaģēt"}
          </button>
        )}
      </div>
      {error && (
        <p className="mt-1 text-sm text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
      {canReact && <EmojiSheet open={open} onClose={() => setOpen(false)} onPick={toggle} title="Reakcija ar emoji" />}
    </div>
  );
}

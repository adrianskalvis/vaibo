"use client";

import { useState, useTransition } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowFatDown, ArrowFatUp } from "@phosphor-icons/react";
import { vote } from "@/lib/actions/forum";
import { cx } from "@/lib/cx";

interface VoteButtonsProps {
  postId: string;
  score: number;
  myVote: number;
  canVote: boolean;
  vertical?: boolean;
}

export function VoteButtons({ postId, score, myVote, canVote, vertical = true }: VoteButtonsProps) {
  const reduce = useReducedMotion();
  const [state, setState] = useState({ score, mine: myVote });
  const [, start] = useTransition();

  const cast = (value: 1 | -1) => {
    if (!canVote) return;
    const next = state.mine === value ? 0 : value;
    const prev = state;
    setState({ score: state.score - state.mine + next, mine: next });
    start(async () => {
      const res = await vote({ postId, value: next as -1 | 0 | 1 });
      if (!res.ok) setState(prev);
    });
  };

  const btn = "grid size-9 place-items-center rounded-[8px] transition-colors disabled:opacity-40";
  return (
    <div className={cx("flex items-center gap-0.5", vertical ? "flex-col" : "flex-row")}>
      <button
        onClick={() => cast(1)}
        disabled={!canVote}
        aria-label="Balsot par"
        aria-pressed={state.mine === 1}
        className={cx(btn, state.mine === 1 ? "text-accent-ink" : "text-muted hover:bg-raised hover:text-text")}
      >
        <ArrowFatUp weight="fill" size={18} />
      </button>
      <motion.span key={state.score} initial={reduce ? false : { scale: 1.3 }} animate={{ scale: 1 }} className="min-w-6 text-center text-sm font-bold tabular-nums">
        {state.score}
      </motion.span>
      <button
        onClick={() => cast(-1)}
        disabled={!canVote}
        aria-label="Balsot pret"
        aria-pressed={state.mine === -1}
        className={cx(btn, state.mine === -1 ? "text-[var(--kirsis-ink)]" : "text-muted hover:bg-raised hover:text-text")}
      >
        <ArrowFatDown weight="fill" size={18} />
      </button>
    </div>
  );
}

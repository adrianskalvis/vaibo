"use client";

import { useState, useTransition } from "react";
import { CheckCircle, Target } from "@phosphor-icons/react";
import { XPChip, StreakChip } from "@/components/ui/XPChip";
import { Sheet } from "@/components/ui/Sheet";
import { Button, ButtonLink } from "@/components/ui/Button";
import { completeQuest } from "@/lib/actions/quest";
import { cx } from "@/lib/cx";

export interface QuestInfo {
  id: string;
  title: string;
  tip: string;
  xp: number;
  done: boolean;
}

interface TopStatusProps {
  xp: number;
  streak: number;
  quest: QuestInfo | null;
  guest?: boolean;
}

// Augšā pa labi vienmēr: XP atlikums, sērija, šodienas uzdevums.
export function TopStatus({ xp, streak, quest, guest }: TopStatusProps) {
  const [open, setOpen] = useState(false);

  if (guest) {
    return (
      <ButtonLink href="/ienakt" size="sm">
        Ienākt
      </ButtonLink>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      <XPChip xp={xp} />
      <StreakChip streak={streak} />
      {quest && (
        <button
          onClick={() => setOpen(true)}
          className={cx(
            "inline-flex min-h-11 max-w-64 items-center gap-1.5 rounded-[12px] px-2.5 text-sm font-semibold transition-colors md:min-h-9",
            quest.done ? "bg-raised text-muted" : "bg-saule text-on-color hover:brightness-105",
          )}
          aria-label={quest.done ? "Šodienas uzdevums izdarīts" : "Šodienas uzdevums"}
        >
          {quest.done ? <CheckCircle weight="fill" size={16} /> : <Target weight="fill" size={16} />}
          <span className="hidden sm:inline md:hidden">{quest.done ? "Izdarīts" : "Uzdevums"}</span>
          <span className="hidden truncate md:inline">{quest.done ? "Uzdevums izdarīts" : quest.title}</span>
          {!quest.done && <span className="hidden shrink-0 md:inline">+{quest.xp}&nbsp;XP</span>}
        </button>
      )}
      {quest && <QuestSheet quest={quest} open={open} onClose={() => setOpen(false)} />}
    </div>
  );
}

function QuestSheet({ quest, open, onClose }: { quest: QuestInfo; open: boolean; onClose: () => void }) {
  const [answer, setAnswer] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await completeQuest({ questId: quest.id, answer });
      setMessage(
        res.ok
          ? { ok: true, text: `Pareizi. +${quest.xp} XP, sērija ${res.data?.streak ?? ""} dienas.` }
          : { ok: false, text: res.error ?? "Neizdevās." },
      );
    });
  };

  return (
    <Sheet open={open} onClose={onClose} title="Šodienas uzdevums">
      <div className="space-y-4 pb-2">
        <p className="text-sm text-muted">Viens uzdevums dienā. 5 minūtes. +{quest.xp} XP.</p>
        <p className="font-display text-xl font-bold text-balance">{quest.title}</p>
        <p className="rounded-[12px] bg-raised p-3 text-sm">
          <span className="font-semibold">Padoms: </span>
          {quest.tip}
        </p>
        {quest.done || message?.ok ? (
          <p className="flex items-center gap-2 font-semibold text-[var(--zale-ink)]" role="status">
            <CheckCircle weight="fill" size={20} />
            {message?.text ?? "Šodienas uzdevums izdarīts, nākamais būs rīt."}
          </p>
        ) : (
          <form onSubmit={submit} className="space-y-3">
            <label className="block text-sm font-medium" htmlFor="quest-answer">
              Tava atbilde
            </label>
            <input
              id="quest-answer"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              className="min-h-12 w-full rounded-[12px] border border-line bg-bg px-4 font-mono text-base outline-none focus:ring-2 focus:ring-accent"
              autoComplete="off"
              maxLength={200}
            />
            {message && !message.ok && (
              <p className="text-sm font-medium text-[var(--kirsis-ink)]" role="alert">
                {message.text}
              </p>
            )}
            <Button type="submit" size="lg" className="w-full" disabled={pending || !answer.trim()}>
              {pending ? "Pārbaudu" : "Iesniegt"}
            </Button>
          </form>
        )}
      </div>
    </Sheet>
  );
}

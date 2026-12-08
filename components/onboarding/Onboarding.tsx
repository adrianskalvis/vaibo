"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { ClubIconClient } from "@/components/onboarding/ClubIconClient";
import { CoverEditor } from "@/components/cover/CoverEditor";
import { finishOnboarding } from "@/lib/actions/profile";
import { joinClub } from "@/lib/actions/clubs";
import { INTERESTS, type ClubColor } from "@/lib/types";
import { cx } from "@/lib/cx";
import { MascotSlot } from "@/components/ui/MascotSlot";

interface SuggestedClub {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  color: ClubColor;
  interests: string[];
  member_count: number;
}

interface OnboardingProps {
  username: string;
  clubs: SuggestedClub[];
  firstSticker: { id: string; slug: string; name: string; rarity: "parasta" | "reta" | "holo"; image_path: string } | null;
}

const SUGGESTED = 3;
// Galvenās grupas čats (seed.sql slug "vaibo"). /sakums ir maršruta apstrādātājs, uz to klientā nepārslēdzamies.
const MAIN_CHAT = "/g/vaibo/cats";

function suggest(clubs: SuggestedClub[], picked: string[]) {
  const score = (c: SuggestedClub) => c.interests.filter((i) => picked.includes(i)).length;
  return [...clubs].sort((a, b) => score(b) - score(a) || b.member_count - a.member_count).slice(0, SUGGESTED);
}

// Trīs soļi, bez tūres un padomiem. Grupas var izlaist.
export function Onboarding({ username, clubs, firstSticker }: OnboardingProps) {
  const router = useRouter();
  const reduce = useReducedMotion();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [picked, setPicked] = useState<string[]>([]);
  const [joined, setJoined] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const toggle = (slug: string) => setPicked((p) => (p.includes(slug) ? p.filter((x) => x !== slug) : [...p, slug]));

  const join = (id: string) =>
    start(async () => {
      const res = await joinClub(id);
      if (res.ok) setJoined((j) => [...j, id]);
      else setError(res.error ?? "Neizdevās.");
    });

  const toSticker = () =>
    start(async () => {
      const res = await finishOnboarding(picked);
      if (!res.ok) return setError(res.error ?? "Neizdevās.");
      setError(null);
      setStep(3);
    });

  const slide = { initial: { x: 40, opacity: 0 }, animate: { x: 0, opacity: 1 }, exit: { x: -40, opacity: 0 } };
  const firstJoined = clubs.find((c) => joined.includes(c.id));

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-5 py-8">
      <div className="mb-8 flex items-center gap-2" role="progressbar" aria-valuemin={1} aria-valuemax={3} aria-valuenow={step} aria-label="Solis">
        {[1, 2, 3].map((n) => (
          <span key={n} className={cx("h-1.5 flex-1 rounded-full", n <= step ? "bg-saule" : "bg-raised")} />
        ))}
      </div>
      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.section key="s1" {...slide} className="flex flex-1 flex-col">
            <h1 className="font-display text-4xl leading-tight font-extrabold md:text-5xl">Kas tev patīk, {username}?</h1>
            <p className="mt-2 text-muted">Spied vienu vai vairākus.</p>
            <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {INTERESTS.map((i) => {
                const on = picked.includes(i.slug);
                return (
                  <motion.button
                    key={i.slug}
                    data-color={i.color}
                    onClick={() => toggle(i.slug)}
                    whileTap={reduce ? undefined : { scale: 0.94 }}
                    aria-pressed={on}
                    className={cx(
                      "relative flex min-h-28 items-end rounded-[20px] p-4 text-left font-display text-2xl font-extrabold transition-colors",
                      on ? "bg-accent text-on-color" : "bg-surface text-text hover:bg-raised",
                    )}
                  >
                    {on && (
                      <span className="absolute top-3 right-3 grid size-7 place-items-center rounded-full bg-on-color text-[var(--accent)]">
                        <Check weight="bold" size={16} />
                      </span>
                    )}
                    {i.label}
                  </motion.button>
                );
              })}
            </div>
            <div className="mt-auto pt-8">
              <Button size="xl" className="w-full" onClick={() => setStep(2)} disabled={picked.length === 0}>
                Tālāk
              </Button>
            </div>
          </motion.section>
        )}

        {step === 2 && (
          <motion.section key="s2" {...slide} className="flex flex-1 flex-col">
            <h1 className="font-display text-4xl leading-tight font-extrabold md:text-5xl">Šīs grupas tev varētu patikt</h1>
            <p className="mt-2 text-muted">Spied &quot;Iekšā&quot;. Vari arī izlaist.</p>
            <ul className="mt-8 space-y-3">
              {suggest(clubs, picked).map((c) => {
                const isIn = joined.includes(c.id);
                return (
                  <li key={c.id} data-color={c.color} className="flex items-center gap-4 rounded-[20px] bg-surface p-4">
                    <ClubIconClient name={c.name} color={c.color} />
                    <div className="min-w-0 flex-1">
                      <p className="font-display text-lg font-bold">{c.name}</p>
                      <p className="truncate text-sm text-muted">{c.description ?? `${c.member_count} biedri`}</p>
                    </div>
                    <Button variant={isIn ? "secondary" : "primary"} onClick={() => !isIn && join(c.id)} disabled={pending || isIn}>
                      {isIn ? "Esi iekšā" : "Iekšā"}
                    </Button>
                  </li>
                );
              })}
            </ul>
            {error && (
              <p className="mt-3 text-sm text-[var(--kirsis-ink)]" role="alert">
                {error}
              </p>
            )}
            <div className="mt-auto flex gap-2 pt-8">
              <Button variant="ghost" size="xl" onClick={toSticker} disabled={pending}>
                Izlaist
              </Button>
              <Button size="xl" className="flex-1" onClick={toSticker} disabled={pending}>
                {pending ? "Mirklīti" : "Tālāk"}
              </Button>
            </div>
          </motion.section>
        )}

        {step === 3 && (
          <motion.section key="s3" {...slide} className="flex flex-1 flex-col">
            <div className="flex flex-col-reverse items-start gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <div className="min-w-0">
                <h1 className="font-display text-4xl leading-tight font-extrabold md:text-5xl">Tava pirmā uzlīme</h1>
                <p className="mt-2 text-muted">Pieskaries uzlīmei, tad pavelc to, kur gribi. Tas ir tavs vāks, to redz citi.</p>
              </div>
              <MascotSlot mood="mirklis" size={96} className="-ml-4 sm:ml-0 md:size-[120px]" />
            </div>
            <div className="mt-6">
              {firstSticker ? (
                <CoverEditor
                  initial={[]}
                  owned={[firstSticker]}
                  bg="nakts"
                  saveLabel="Pielīmēt"
                  onSaved={() => router.push(firstJoined ? `/g/${firstJoined.slug}/cats` : MAIN_CHAT)}
                />
              ) : (
                <Button size="xl" onClick={() => router.push(MAIN_CHAT)}>
                  Uz grupām
                </Button>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </main>
  );
}

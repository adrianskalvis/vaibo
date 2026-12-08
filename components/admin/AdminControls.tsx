"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { X } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { addCaptain, deleteDemoData, handleReport, moderateReport, removeCaptain } from "@/lib/actions/admin";
import { reviewShip } from "@/lib/actions/ships";
import type { ActionResult } from "@/lib/types";

const MAX_CAPTAINS = 5;

function useAction() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionResult<unknown>>, after?: () => void) =>
    start(async () => {
      const res = await fn();
      if (!res.ok) return setError(res.error ?? "Neizdevās.");
      setError(null);
      after?.();
      router.refresh();
    });
  return { error, pending, run };
}

function ErrorText({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
      {text}
    </p>
  );
}

const REMOVE_LABEL = { message: "Dzēst ziņu", post: "Dzēst tēmu", comment: "Dzēst atbildi", assignment: "Dzēst uzdevumu" } as const;
type Removable = keyof typeof REMOVE_LABEL;

// Ziņu, tēmu un atbildi dzēš no šejienes ar apstiprinājumu, tāpat kā forumā.
// Profilu un projektu labo to pašu lapās, tāpēc tiem ir tikai "Aizvērt ziņojumu".
export function ReportActions({ id, targetType, deleted }: { id: string; targetType: string; deleted: boolean }) {
  const { error, pending, run } = useAction();
  const [confirm, setConfirm] = useState(false);
  const removable = targetType in REMOVE_LABEL && !deleted;
  const label = removable ? REMOVE_LABEL[targetType as Removable] : "";

  if (confirm) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="danger" disabled={pending} onClick={() => run(() => moderateReport({ id, action: "remove" }))}>
          {pending ? "Dzēšu" : `Jā, ${label.toLowerCase()}`}
        </Button>
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirm(false)}>
          Atcelt
        </Button>
        <ErrorText text={error} />
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      {removable ? (
        <Button size="sm" variant="dangerSoft" disabled={pending} onClick={() => setConfirm(true)}>
          {label}
        </Button>
      ) : (
        <Button
          size="sm"
          disabled={pending}
          onClick={() => run(() => (deleted ? moderateReport({ id, action: "remove" }) : handleReport({ id, status: "resolved" })))}
        >
          Aizvērt ziņojumu
        </Button>
      )}
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => moderateReport({ id, action: "dismiss" }))}>
        Noraidīt ziņojumu
      </Button>
      <ErrorText text={error} />
    </div>
  );
}

interface CaptainBoxesProps {
  clubId: string;
  clubName: string;
  admins: Array<{ id: string; username: string }>;
}

// 5 lodziņi: aizpildītie ir kapteiņi, pirmajā tukšajā var ierakstīt segvārdu.
export function CaptainBoxes({ clubId, clubName, admins }: CaptainBoxesProps) {
  const { error, pending, run } = useAction();
  const [name, setName] = useState("");
  const empty = Math.max(0, MAX_CAPTAINS - admins.length);
  return (
    <div className="space-y-2">
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {admins.map((a) => (
          <li key={a.id} className="flex min-h-11 items-center justify-between gap-1 rounded-[12px] bg-raised pr-1 pl-3 text-sm font-semibold">
            <span className="truncate">{a.username}</span>
            <button
              onClick={() => run(() => removeCaptain(clubId, a.id))}
              disabled={pending}
              aria-label={`Noņemt ${a.username} no ${clubName} kapteiņiem`}
              className="grid size-9 shrink-0 place-items-center rounded-[8px] text-muted hover:bg-line hover:text-text"
            >
              <X size={14} weight="bold" />
            </button>
          </li>
        ))}
        {Array.from({ length: empty }, (_, i) =>
          i === 0 ? (
            <li key="add">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  run(() => addCaptain({ clubId, username: name }), () => setName(""));
                }}
              >
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="segvārds"
                  aria-label={`Jauns kapteinis grupai ${clubName}`}
                  disabled={pending}
                  className="min-h-11 w-full rounded-[12px] border-2 border-dashed border-line bg-transparent px-3 text-sm outline-none focus:border-accent"
                />
              </form>
            </li>
          ) : (
            <li key={`e${i}`} className="min-h-11 rounded-[12px] border-2 border-dashed border-line/50" aria-hidden />
          ),
        )}
      </ul>
      <ErrorText text={error} />
    </div>
  );
}

export function ShipReview({ id }: { id: string }) {
  const { error, pending, run } = useAction();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button size="sm" disabled={pending} onClick={() => run(() => reviewShip(id, true))}>
        Apstiprināt
      </Button>
      <Button size="sm" variant="ghost" disabled={pending} onClick={() => run(() => reviewShip(id, false))}>
        Noraidīt
      </Button>
      <ErrorText text={error} />
    </div>
  );
}

export function DemoDelete({ count }: { count: number }) {
  const { error, pending, run } = useAction();
  const [confirm, setConfirm] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  if (done) return <p role="status">Izdzēsts. {done}</p>;
  const remove = () =>
    run(async () => {
      const res = await deleteDemoData();
      if (res.ok && res.data) setDone(res.data.summary);
      return res;
    });
  return (
    <div className="space-y-2">
      {confirm ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="danger" disabled={pending} onClick={remove}>
            {pending ? "Dzēšu" : `Jā, dzēst ${count} demo lietotāju saturu`}
          </Button>
          <Button variant="ghost" onClick={() => setConfirm(false)}>
            Atcelt
          </Button>
        </div>
      ) : (
        <Button variant="secondary" disabled={count === 0} onClick={() => setConfirm(true)}>
          Dzēst demo datus
        </Button>
      )}
      <ErrorText text={error} />
    </div>
  );
}

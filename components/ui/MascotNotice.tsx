"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { MascotSlot } from "@/components/ui/MascotSlot";
import type { MascotMood } from "@/lib/mascot";

type MascotNoticeProps = {
  // localStorage atslēga: pēc "Aizvērt" šī ziņa vairs nerādās šajā pārlūkā.
  storageKey: string;
  mood: MascotMood;
  title: string;
  body: string;
  testId: string;
  className?: string;
};

function readSeen(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    // Privātais režīms bez localStorage: ziņa rādās, aizvēršana strādā līdz pārlādei.
    return false;
  }
}

// Vienreizēja josla ar Vaibiņu (grupas sveiciens, apstiprināts projekts). Serverī nerādās, tāpēc HTML sakrīt.
export function MascotNotice({ storageKey, mood, title, body, testId, className }: MascotNoticeProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- localStorage ir tikai pārlūkā
    if (!readSeen(storageKey)) setOpen(true);
  }, [storageKey]);

  if (!open) return null;

  const close = () => {
    try {
      window.localStorage.setItem(storageKey, "1");
    } catch {
      // Nav kur saglabāt. Josla vienalga aizveras.
    }
    setOpen(false);
  };

  return (
    <section aria-label={title} data-testid={testId} className={`flex flex-wrap items-center gap-x-4 gap-y-2 bg-surface px-4 pt-3 pb-3 ${className ?? ""}`}>
      <MascotSlot mood={mood} size={96} className="-mb-3 self-end" />
      <div className="min-w-0 flex-1 basis-[calc(100%-112px)] sm:basis-0">
        <h2 className="font-display text-lg leading-snug font-bold">{title}</h2>
        <p className="mt-0.5 text-sm text-muted">{body}</p>
      </div>
      <Button size="sm" variant="secondary" onClick={close} className="ml-[112px] sm:ml-0">
        Aizvērt
      </Button>
    </section>
  );
}

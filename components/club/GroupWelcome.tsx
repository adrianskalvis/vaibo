"use client";

import { useSyncExternalStore } from "react";
import { MascotNotice } from "@/components/ui/MascotNotice";

// Sveiciens rādās tikai jaunam biedram (pirmās 7 dienas grupā) un tikai līdz "Aizvērt".
const WELCOME_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

function isFresh(joinedAt: string | null): boolean {
  if (!joinedAt) return false;
  const joined = Date.parse(joinedAt);
  return Number.isFinite(joined) && Date.now() - joined < WELCOME_WINDOW_MS;
}

const noop = () => () => {};

export function GroupWelcome({ clubId, clubName, joinedAt }: { clubId: string; clubName: string; joinedAt: string | null }) {
  // Laiku salīdzina tikai pārlūkā, lai servera un pārlūka HTML sakristu.
  const fresh = useSyncExternalStore(noop, () => isFresh(joinedAt), () => false);
  if (!fresh) return null;
  return (
    <MascotNotice
      storageKey={`vaibo:sveiks:${clubId}`}
      mood="sveiks"
      title={`Tu esi grupā ${clubName}`}
      body="Uzraksti čatā, ko šobrīd taisi. Pasākumi un projekti ir kanālu sarakstā."
      testId="group-welcome"
    />
  );
}

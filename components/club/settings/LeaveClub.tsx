"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { leaveClub } from "@/lib/actions/clubs";

interface LeaveClubProps {
  clubId: string;
  isClass: boolean;
  // Privātā grupā atpakaļ tiek tikai ar pieteikumu vai ielūguma kodu.
  isPrivate: boolean;
}

// "Iziet no grupas" ar apstiprinājumu. Datubāze (rpc_leave_club) aptur galveno grupu un pēdējo kapteini.
export function LeaveClub({ clubId, isClass, isPrivate }: LeaveClubProps) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const label = isClass ? "Iziet no klases" : "Iziet no grupas";

  const leave = () =>
    start(async () => {
      const res = await leaveClub(clubId);
      if (!res.ok) return setError(res.error ?? "Neizdevās iziet. Mēģini vēlreiz.");
      router.push("/");
      router.refresh();
    });

  return (
    <div>
      {confirming ? (
        <div className="flex flex-wrap items-center gap-2">
          <p className="mb-1 w-full text-sm text-text" role="status">
            Ziņas paliks. Atpakaļ varēsi ienākt {isClass || isPrivate ? "ar pieteikumu vai kodu" : "tāpat kā pirmo reizi"}.
          </p>
          <Button variant="secondary" disabled={pending} onClick={() => setConfirming(false)} autoFocus>
            Palikt
          </Button>
          <Button variant="danger" disabled={pending} onClick={leave}>
            {pending ? "Mirklīti" : label}
          </Button>
        </div>
      ) : (
        <Button variant="dangerSoft" onClick={() => setConfirming(true)}>
          {label}
        </Button>
      )}
      {error && (
        <p className="mt-2 text-sm text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

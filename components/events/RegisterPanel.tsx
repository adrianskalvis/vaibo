"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button, ButtonLink } from "@/components/ui/Button";
import { SeatMeter } from "@/components/ui/SeatMeter";
import { cancelRegistration, registerForEvent } from "@/lib/actions/events";

interface RegisterPanelProps {
  eventId: string;
  seats: number;
  taken: number;
  waitlist: number;
  myStatus: "confirmed" | "waitlist" | null;
  myPosition: number | null;
  signedIn: boolean;
  // Aprēķina serveris: pieprasījuma laiks, Vaibo+ biedri var pieteikties agrāk (datubāze pārbauda precīzi).
  notOpen: boolean;
}

// "Iekšā" caur rpc_register. Skaitītājs mainās uzreiz, pēc tam salīdzina ar serveri.
export function RegisterPanel(props: RegisterPanelProps) {
  const router = useRouter();
  const [state, setState] = useState({ taken: props.taken, waitlist: props.waitlist, status: props.myStatus, position: props.myPosition });
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const full = state.taken >= props.seats;
  const notOpen = props.notOpen;

  const join = () =>
    start(async () => {
      setError(null);
      const res = await registerForEvent(props.eventId);
      if (!res.ok || !res.data) return setError(res.error ?? "Neizdevās.");
      setState((s) =>
        res.data!.status === "confirmed"
          ? { ...s, taken: s.taken + 1, status: "confirmed", position: s.taken + 1 }
          : { ...s, waitlist: s.waitlist + 1, status: "waitlist", position: s.waitlist + 1 },
      );
      router.refresh();
    });

  const leave = () =>
    start(async () => {
      setError(null);
      const res = await cancelRegistration(props.eventId);
      if (!res.ok) return setError(res.error ?? "Neizdevās.");
      setState((s) =>
        s.status === "confirmed"
          ? { ...s, taken: s.waitlist > 0 ? s.taken : s.taken - 1, waitlist: Math.max(0, s.waitlist - 1), status: null, position: null }
          : { ...s, waitlist: s.waitlist - 1, status: null, position: null },
      );
      router.refresh();
    });

  return (
    <div className="space-y-4 rounded-[20px] bg-surface p-5">
      <SeatMeter taken={state.taken} seats={props.seats} waitlist={state.waitlist} />
      {state.status === "confirmed" && (
        <p className="font-display text-xl font-bold" role="status">
          Tu esi iekšā, tev ir {state.position}. vieta.
        </p>
      )}
      {state.status === "waitlist" && (
        <p className="font-display text-xl font-bold" role="status">
          Vietu vairs nav. Tu esi {state.position}. rindā.
        </p>
      )}
      {error && (
        <p className="text-sm font-medium text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
      {!props.signedIn ? (
        <ButtonLink href="/ienakt" size="lg" className="w-full">
          Ienākt un pieteikties
        </ButtonLink>
      ) : state.status ? (
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/mani-pasakumi" variant="secondary">
            Mana biļete
          </ButtonLink>
          <Button variant="ghost" onClick={leave} disabled={pending}>
            Atteikties
          </Button>
        </div>
      ) : (
        <Button size="lg" className="w-full" onClick={join} disabled={pending || notOpen}>
          {notOpen ? "Pieteikšanās vēl nav atvērta" : pending ? "Mirklīti" : full ? "Stāties rindā" : "Iekšā"}
        </Button>
      )}
      <p className="text-xs text-muted">
        {props.seats} vietas. Kad beidzas, beidzas. Ja netiec, atsakies, un vieta aiziet nākamajam rindā.
      </p>
    </div>
  );
}

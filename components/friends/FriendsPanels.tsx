"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { useOnline } from "@/components/presence/OnlinePresence";
import { removeFriend, respondFriendRequest, unblockUser } from "@/lib/actions/friends";
import type { FriendPerson } from "@/lib/data/friends";
import type { ActionResult } from "@/lib/types";

function PersonLink({ person, online }: { person: FriendPerson; online?: boolean }) {
  return (
    <Link href={`/u/${person.username}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-[8px] px-2 hover:bg-raised">
      <span className="relative shrink-0">
        <Avatar name={person.username} src={person.avatar_url} userId={person.id} size={36} />
        {online && <span className="absolute -right-0.5 -bottom-0.5 size-3.5 rounded-full border-2 border-surface bg-zale" aria-hidden />}
      </span>
      <span className="truncate font-semibold">{person.username}</span>
    </Link>
  );
}

// Draugi ar klātbūtni: tiešsaistē esošie augšā.
export function FriendList({ friends }: { friends: FriendPerson[] }) {
  const online = useOnline();
  const sorted = [...friends].sort((a, b) => Number(online.has(b.id)) - Number(online.has(a.id)));
  return (
    <ul className="space-y-1">
      {sorted.map((f) => (
        <li key={f.id} className="flex items-center rounded-[12px] bg-surface p-1.5">
          <PersonLink person={f} online={online.has(f.id)} />
          <span className="px-2 text-xs text-muted">{online.has(f.id) ? "tiešsaistē" : "nav tiešsaistē"}</span>
        </li>
      ))}
    </ul>
  );
}

type Kind = "incoming" | "outgoing" | "blocked";

// Pieprasījumu un bloķēto rinda ar pogām.
export function PersonRow({ person, kind }: { person: FriendPerson; kind: Kind }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (action: () => Promise<ActionResult>) =>
    start(async () => {
      setError(null);
      const res = await action();
      if (!res.ok) setError(res.error ?? "Neizdevās. Pamēģini vēlreiz.");
    });

  return (
    <li className="rounded-[12px] bg-surface p-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <PersonLink person={person} />
        {kind === "incoming" && (
          <>
            <Button size="sm" disabled={pending} onClick={() => run(() => respondFriendRequest(person.id, true))}>
              Pieņemt
            </Button>
            <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => respondFriendRequest(person.id, false))}>
              Noraidīt
            </Button>
          </>
        )}
        {kind === "outgoing" && (
          <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => removeFriend(person.id))}>
            Atsaukt
          </Button>
        )}
        {kind === "blocked" && (
          <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => unblockUser(person.id))}>
            Atbloķēt
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="px-2 pt-1 text-sm font-medium text-[var(--kirsis-ink)]">
          {error}
        </p>
      )}
    </li>
  );
}

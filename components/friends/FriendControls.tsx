"use client";

import { useState, useTransition } from "react";
import { Check, UserPlus } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { blockUser, removeFriend, respondFriendRequest, sendFriendRequest, unblockUser } from "@/lib/actions/friends";
import type { ActionResult } from "@/lib/types";
import type { Relation } from "@/lib/data/friends";

// Drauga pogas cita profilā. Pēc darbības serveris pārzīmē lapu (revalidatePath), tāpēc stāvoklis nāk no props.
export function FriendControls({ userId, username, relation }: { userId: string; username: string; relation: Relation }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const run = (action: () => Promise<ActionResult<unknown>>, after?: () => void) =>
    start(async () => {
      setError(null);
      const res = await action();
      if (!res.ok) setError(res.error ?? "Neizdevās. Pamēģini vēlreiz.");
      else after?.();
    });

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      {relation === "none" && (
        <Button size="sm" disabled={pending} onClick={() => run(() => sendFriendRequest(userId))}>
          <UserPlus weight="bold" size={16} aria-hidden /> Pievienot draugu
        </Button>
      )}
      {relation === "pending_out" && (
        <>
          <span className="text-sm font-semibold text-muted">Pieprasījums nosūtīts</span>
          <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => removeFriend(userId))}>
            Atsaukt
          </Button>
        </>
      )}
      {relation === "pending_in" && (
        <>
          <Button size="sm" disabled={pending} onClick={() => run(() => respondFriendRequest(userId, true))}>
            Pieņemt draugu
          </Button>
          <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => respondFriendRequest(userId, false))}>
            Noraidīt
          </Button>
        </>
      )}
      {relation === "friends" && (
        <>
          <span className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--zale-ink)]">
            <Check weight="bold" size={16} aria-hidden /> Draugi
          </span>
          <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirmRemove(true)}>
            Noņemt no draugiem
          </Button>
        </>
      )}
      {relation === "blocked" ? (
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => run(() => unblockUser(userId))}>
          Atbloķēt
        </Button>
      ) : (
        <Button size="sm" variant="ghost" disabled={pending} onClick={() => setConfirmBlock(true)}>
          Bloķēt
        </Button>
      )}
      {error && (
        <p role="alert" className="w-full text-sm font-medium text-[var(--kirsis-ink)]">
          {error}
        </p>
      )}
      <Sheet open={confirmBlock} onClose={() => setConfirmBlock(false)} title={`Bloķēt ${username}?`}>
        <p className="text-muted">{username} vairs nebūs tavos draugos, nevarēs tev sūtīt pieprasījumu un neredzēs tavus draugus. Atbloķēt var jebkurā brīdī.</p>
        <div className="flex gap-2 py-4">
          <Button variant="danger" disabled={pending} onClick={() => run(() => blockUser(userId), () => setConfirmBlock(false))}>
            Bloķēt
          </Button>
          <Button variant="secondary" onClick={() => setConfirmBlock(false)}>
            Atcelt
          </Button>
        </div>
      </Sheet>
      <Sheet open={confirmRemove} onClose={() => setConfirmRemove(false)} title={`Noņemt ${username} no draugiem?`}>
        <p className="text-muted">Jūs vairs nevarēsiet rakstīt viens otram privātas ziņas. Draugos var atkal pievienoties ar jaunu pieprasījumu.</p>
        <div className="flex gap-2 py-4">
          <Button variant="danger" disabled={pending} onClick={() => run(() => removeFriend(userId), () => setConfirmRemove(false))}>
            Noņemt
          </Button>
          <Button variant="secondary" onClick={() => setConfirmRemove(false)}>
            Atcelt
          </Button>
        </div>
      </Sheet>
    </div>
  );
}

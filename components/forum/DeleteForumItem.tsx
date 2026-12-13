"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash } from "@phosphor-icons/react";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { deleteForumItem } from "@/lib/actions/forum";

interface Props {
  kind: "post" | "comment";
  id: string;
  path: string;
  // Kapteinis vai administrators dzēš cita cilvēka ierakstu.
  moderator: boolean;
}

const TEXT = {
  post: { title: "Dzēst tēmu?", body: "Tēma un visas atbildes pazudīs no foruma.", confirm: "Dzēst tēmu" },
  comment: { title: "Dzēst atbildi?", body: "Atbilde pazudīs no tēmas.", confirm: "Dzēst atbildi" },
} as const;

export function DeleteForumItem({ kind, id, path, moderator }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-[8px] px-2 text-xs font-medium text-muted hover:bg-raised hover:text-text md:min-h-9 md:min-w-9"
        aria-label={kind === "post" ? "Dzēst tēmu" : "Dzēst atbildi"}
      >
        <Trash weight="fill" size={14} aria-hidden />
        {kind === "post" && "Dzēst"}
      </button>
      <DeleteForumSheet kind={kind} id={id} path={path} moderator={moderator} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

// Apstiprinājuma logs bez pogas: foruma izvēlne (ForumItemMenu) to atver pati.
export function DeleteForumSheet({ kind, id, path, moderator, open, onClose }: Props & { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const setOpen = (v: boolean) => !v && onClose();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const text = TEXT[kind];

  const remove = () =>
    start(async () => {
      const res = await deleteForumItem({ kind, id, path });
      if (!res.ok) return setError(res.error ?? "Neizdevās izdzēst. Pamēģini vēlreiz.");
      setOpen(false);
      if (kind === "post") router.push(path.replace(/\/[0-9a-f-]{36}$/, ""));
      else router.refresh();
    });

  return (
      <Sheet open={open} onClose={onClose} title={text.title}>
        <div className="space-y-4 pb-2">
          <p>{text.body}</p>
          {moderator && <p className="text-sm text-muted">Tas pazudīs arī autoram. Administratori to redzēs, ja par to ir ziņojums.</p>}
          {error && (
            <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" disabled={pending} onClick={remove}>
              {pending ? "Dzēšu" : text.confirm}
            </Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              Atcelt
            </Button>
          </div>
        </div>
      </Sheet>
  );
}

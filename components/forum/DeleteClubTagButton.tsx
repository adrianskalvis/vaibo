"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { deleteClubTag } from "@/lib/actions/forum";

interface DeleteClubTagButtonProps {
  tag: { id: string; slug: string };
  isLast: boolean;
  onDeleted?: () => void;
}

// Grupas birkas dzēšana ar apstiprinājumu. Pēdējo grupas birku dzēst nevar (rpc_delete_club_tag), tāpēc poga tad nav aktīva.
export function DeleteClubTagButton({ tag, isLast, onDeleted }: DeleteClubTagButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const confirm = () => {
    setError(null);
    start(async () => {
      const res = await deleteClubTag(tag.id);
      if (!res.ok) return setError(res.error ?? "Birka netika izdzēsta. Pamēģini vēlreiz.");
      setOpen(false);
      onDeleted?.();
      router.refresh();
    });
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={isLast}
        aria-label={`Dzēst birku #${tag.slug}`}
        title={isLast ? "Grupai jāpaliek vismaz vienai birkai." : undefined}
        className="grid size-11 shrink-0 place-items-center rounded-[8px] text-[var(--kirsis-ink)] hover:bg-line disabled:text-muted disabled:hover:bg-transparent lg:size-9"
      >
        <Trash weight="bold" size={16} aria-hidden />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Dzēst birku #${tag.slug}?`}>
        <div className="space-y-3 pb-4">
          <p>Tēmas paliks forumā, tikai bez šīs birkas.</p>
          {error && (
            <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={confirm} disabled={pending}>
              {pending ? "Dzēšu" : "Dzēst birku"}
            </Button>
            <Button variant="secondary" onClick={() => setOpen(false)}>
              Atcelt
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}

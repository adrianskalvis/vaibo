"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { deleteAssignment } from "@/lib/actions/assignments";

// Dzēšana ar apstiprinājumu. Datubāzē tā ir mīkstā dzēšana, iesniegumi paliek.
export function DeleteAssignmentButton({ id, slug, title }: { id: string; slug: string; title: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const confirm = () => {
    setError(null);
    start(async () => {
      const res = await deleteAssignment(id, slug);
      if (!res.ok) return setError(res.error ?? "Neizdevās.");
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <>
      <Button variant="dangerSoft" size="sm" onClick={() => setOpen(true)}>
        <Trash weight="bold" size={16} aria-hidden />
        Dzēst
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Dzēst uzdevumu?">
        <div className="space-y-3 pb-4">
          <p>
            Uzdevums „{title}” pazudīs skolēniem no saraksta. Ja tas nāca no Classroom, nākamā sinhronizācija to neatjaunos.
          </p>
          {error && (
            <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
              {error}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="danger" onClick={confirm} disabled={pending}>
              {pending ? "Dzēš" : "Dzēst uzdevumu"}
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

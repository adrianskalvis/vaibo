"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { createEvent } from "@/lib/actions/events";

const field = "min-h-11 w-full rounded-[12px] bg-raised px-3 outline-none focus:ring-2 focus:ring-accent";

export function NewEventButton({ clubId, clubSlug }: { clubId: string; clubSlug: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(createEvent, null);

  // Pēc veiksmīgas izveides logs aizveras, jo stāvoklis ir "ok". Nav setState efektā.
  const shown = open && !state?.ok;
  useEffect(() => {
    if (state?.ok && state.data) {
      router.push(`/g/${clubSlug}/pasakumi/${state.data.id}`);
    }
  }, [state, clubSlug, router]);

  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Plus weight="bold" size={16} aria-hidden />
        Jauns pasākums
      </Button>
      <Sheet open={shown} onClose={() => setOpen(false)} title="Jauns pasākums">
        <form action={action} className="space-y-3 pb-3">
          <input type="hidden" name="clubId" value={clubId} />
          <input type="hidden" name="clubSlug" value={clubSlug} />
          <label className="block text-sm font-medium" htmlFor="e-title">
            Nosaukums
          </label>
          <input id="e-title" name="title" required maxLength={100} className={field} placeholder="Git no nulles" />
          <label className="block text-sm font-medium" htmlFor="e-when">
            Kad
          </label>
          <input id="e-when" name="startsAt" type="datetime-local" required className={field} />
          <label className="block text-sm font-medium" htmlFor="e-where">
            Kur
          </label>
          <input id="e-where" name="location" required maxLength={100} className={field} placeholder="VTDT, 214. kabinets" />
          <label className="block text-sm font-medium" htmlFor="e-seats">
            Vietu skaits
          </label>
          <input id="e-seats" name="seats" type="number" min={1} max={500} defaultValue={20} required className={field} />
          <label className="block text-sm font-medium" htmlFor="e-desc">
            Ko darīsim
          </label>
          <textarea id="e-desc" name="description" rows={3} maxLength={1000} className={`${field} py-2`} />
          {state && !state.ok && (
            <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
              {state.error}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? "Saglabāju" : "Izveidot pasākumu"}
          </Button>
        </form>
      </Sheet>
    </>
  );
}

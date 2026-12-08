"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Ticket } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { ticketsFor } from "@/lib/plus/perks";

const MAX_ENTRIES = 3;

function TicketRow({ label, count }: { label: string; count: number }) {
  return (
    <li className="rounded-[8px] bg-raised px-3 py-2">
      <p className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="font-semibold" data-testid={`tickets-${label}`}>
          {count} {count % 10 === 1 && count % 100 !== 11 ? "biļete" : "biļetes"}
        </span>
      </p>
      <div className={count > 0 ? "mt-2 flex flex-wrap gap-1" : "hidden"}>
        <AnimatePresence>
          {Array.from({ length: count }, (_, i) => (
            <motion.span
              key={i}
              initial={{ y: -10, opacity: 0, rotate: -12 }}
              animate={{ y: 0, opacity: 1, rotate: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 18 }}
            >
              <Ticket weight="fill" size={28} className="text-[var(--kirsis-ink)]" aria-hidden />
            </motion.span>
          ))}
        </AnimatePresence>
      </div>
    </li>
  );
}

// Izloze: katra dalība dod 1 biļeti, ar Vaibo+ 2 (enter_raffle datubāzē).
export function TicketsPreview() {
  const [entries, setEntries] = useState(0);
  const full = entries >= MAX_ENTRIES;
  return (
    <div>
      <p className="font-display text-xl font-bold">Izloze: uzlīmju paka</p>
      <div className="mt-3 flex gap-2">
        <Button variant="danger" onClick={() => setEntries((n) => Math.min(MAX_ENTRIES, n + 1))} disabled={full}>
          Piedalīties
        </Button>
        <Button variant="secondary" onClick={() => setEntries(0)} disabled={entries === 0}>
          Sākt no jauna
        </Button>
      </div>
      <ul className="mt-3 space-y-2" aria-live="polite">
        <TicketRow label="Bez Vaibo+" count={ticketsFor(entries, false)} />
        <TicketRow label="Ar Vaibo+" count={ticketsFor(entries, true)} />
      </ul>
      <p className="mt-3 text-sm text-muted">{full ? "Šajā piemērā vairāk izložu nav." : "Katrā izlozē var piedalīties vienreiz."}</p>
    </div>
  );
}

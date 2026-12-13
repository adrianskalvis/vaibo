"use client";

// Compilo SQL (BACKLOG 32): tabulas ar kolonnām, tipiem un atslēgām, zem tām funkcijas.
import { useState } from "react";
import type { SqlSchema as Schema } from "@/lib/compilo/runner-sql";
import { SqlEr } from "./SqlEr";

type View = "list" | "diagram";
const VIEWS: { id: View; label: string }[] = [
  { id: "list", label: "Saraksts" },
  { id: "diagram", label: "Shēma" },
];

export function SqlSchema({ schema }: { schema: Schema | null }) {
  const [view, setView] = useState<View>("list");
  if (!schema) return null;
  const hasTables = schema.tables.length > 0;
  const diagram = hasTables && view === "diagram";
  return (
    <details open className="order-last border-t border-line/50 md:order-none md:border-t-0 border-b border-line/50 px-3 py-2 text-sm" data-testid="sql-schema">
      <summary className="min-h-11 md:min-h-9 cursor-pointer content-center font-semibold text-muted">
        Tabulas ({schema.tables.length}){schema.functions.length > 0 && `, funkcijas (${schema.functions.length})`}
      </summary>
      {schema.tables.length === 0 && <p className="py-1 text-muted">Tabulu vēl nav. Izveido ar create table.</p>}
      {hasTables && (
        <div className="flex gap-1 py-1">
          {VIEWS.map((v) => (
            <button
              key={v.id}
              type="button"
              aria-pressed={view === v.id}
              onClick={() => setView(v.id)}
              className="min-h-11 md:min-h-9 rounded-[12px] px-2 text-muted hover:bg-raised aria-pressed:bg-raised aria-pressed:text-text"
            >
              {v.label}
            </button>
          ))}
        </div>
      )}
      {diagram && <SqlEr schema={schema} />}
      <ul className="flex max-h-56 flex-col gap-2 overflow-auto py-1">
        {!diagram && schema.tables.map((t) => (
          <li key={t.name}>
            <span className="font-mono font-semibold">{t.name}</span>
            <ul className="pl-3 font-mono text-[13px] text-muted">
              {t.columns.map((c) => (
                <li key={c.name}>
                  {c.name} <span>{c.type}</span>
                  {c.pk && <span className="ml-1 rounded-[8px] bg-raised px-1 text-text">PK</span>}
                  {c.fk && <span className="ml-1 rounded-[8px] bg-raised px-1 text-text">FK → {c.fk}</span>}
                </li>
              ))}
            </ul>
          </li>
        ))}
        {schema.functions.map((f) => (
          <li key={f} className="font-mono text-[13px]">
            <span className="text-muted">funkcija</span> {f}
          </li>
        ))}
      </ul>
    </details>
  );
}

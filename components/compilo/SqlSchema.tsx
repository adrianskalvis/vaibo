"use client";

// Compilo SQL (BACKLOG 32): tabulas ar kolonnām, tipiem un atslēgām, zem tām funkcijas.
import type { SqlSchema as Schema } from "@/lib/compilo/runner-sql";

export function SqlSchema({ schema }: { schema: Schema | null }) {
  if (!schema) return null;
  return (
    <details open className="order-last border-t border-line/50 md:order-none md:border-t-0 border-b border-line/50 px-3 py-2 text-sm" data-testid="sql-schema">
      <summary className="min-h-11 md:min-h-9 cursor-pointer content-center font-semibold text-muted">
        Tabulas ({schema.tables.length}){schema.functions.length > 0 && `, funkcijas (${schema.functions.length})`}
      </summary>
      {schema.tables.length === 0 && <p className="py-1 text-muted">Tabulu vēl nav. Izveido ar create table.</p>}
      <ul className="flex max-h-56 flex-col gap-2 overflow-auto py-1">
        {schema.tables.map((t) => (
          <li key={t.name}>
            <span className="font-mono font-semibold">{t.name}</span>
            <ul className="pl-3 font-mono text-[13px] text-muted">
              {t.columns.map((c) => (
                <li key={c.name}>
                  {c.name} <span>{c.type}</span>
                  {c.pk && <span className="ml-1 rounded-[6px] bg-raised px-1 text-text">PK</span>}
                  {c.fk && <span className="ml-1 rounded-[6px] bg-raised px-1 text-text">FK → {c.fk}</span>}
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

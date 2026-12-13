"use client";

// Compilo SQL (BACKLOG 32): ER shēma kā SVG. Izkārtojums nāk no erLayout, SVG mērogojas ar viewBox.
import { useMemo } from "react";
import type { SqlSchema } from "@/lib/compilo/runner-sql";
import { ER_BOX_W, ER_HEAD_H, ER_MAX_TABLES, ER_ROW_H, clip, erLayout } from "@/lib/compilo/er-layout";

const TABLE_NAME_CHARS = 28;
const TYPE_X = 132;

const tablesWord = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? "tabula" : "tabulas");
const linksWord = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? "saite" : "saites");

export function SqlEr({ schema }: { schema: SqlSchema }) {
  const layout = useMemo(() => erLayout(schema), [schema]);
  const shown = layout.boxes.length;
  const label = `ER shēma: ${shown} ${tablesWord(shown)}, ${layout.edges.length} ${linksWord(layout.edges.length)}`;

  return (
    <div className="max-h-96 overflow-auto py-1" data-testid="sql-er">
      <svg
        viewBox={`0 0 ${layout.width} ${layout.height}`}
        // Telefonā diagramma netiek saspiesta: tā saglabā savu platumu un ritinās uz sāniem.
        style={{ minWidth: layout.width }}
        className="h-auto w-full font-mono text-text"
        role="img"
        aria-label={label}
      >
        <title>{label}</title>
        <defs>
          <marker id="sql-er-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className="fill-muted" />
          </marker>
        </defs>
        {layout.boxes.map((b) => (
          <g key={b.name}>
            <rect x={b.x} y={b.y} width={ER_BOX_W} height={b.h} rx={8} className="fill-surface" />
            <rect x={b.x} y={b.y} width={ER_BOX_W} height={ER_HEAD_H} rx={8} className="fill-raised" />
            <text x={b.x + 8} y={b.y + ER_HEAD_H / 2} dominantBaseline="central" fontSize={13} fontWeight={600} fill="currentColor">
              {clip(b.name, TABLE_NAME_CHARS)}
            </text>
            {b.columns.map((c, i) => {
              const y = b.y + ER_HEAD_H + i * ER_ROW_H + ER_ROW_H / 2;
              return (
                <g key={i} fontSize={12}>
                  <text x={b.x + 8} y={y} dominantBaseline="central" fill="currentColor">{c.name}</text>
                  <text x={b.x + TYPE_X} y={y} dominantBaseline="central" className="fill-muted">{c.type}</text>
                  {c.key && (
                    <text x={b.x + ER_BOX_W - 8} y={y} dominantBaseline="central" textAnchor="end" fontWeight={600} fill="currentColor">
                      {c.key}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        ))}
        {layout.edges.map((e, i) => (
          <path key={i} d={e.d} fill="none" strokeWidth={1.5} className="stroke-muted" markerEnd="url(#sql-er-arrow)" />
        ))}
      </svg>
      {layout.hidden > 0 && (
        <p className="pt-1 text-muted">
          Shēmā parādītas pirmās {ER_MAX_TABLES} tabulas, vēl {layout.hidden} ir sarakstā.
        </p>
      )}
    </div>
  );
}

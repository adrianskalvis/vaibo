"use client";

// Valodu saraksts: datorā šaura kolonna pa kreisi, telefonā rinda virs redaktora.
import { cx } from "@/lib/cx";
import type { Language, LanguageId } from "@/lib/compilo/languages";

const BADGE: Record<LanguageId, string> = {
  html: "HTML",
  javascript: "JS",
  python: "PY",
  php: "PHP",
  c: "C",
  cpp: "C++",
  sql: "SQL",
};

export function LanguageList({
  languages,
  active,
  onPick,
}: {
  languages: readonly Language[];
  active: LanguageId;
  onPick: (id: LanguageId) => void;
}) {
  return (
    <nav aria-label="Valodas" className="shrink-0 border-b border-line/50 md:w-24 md:border-r md:border-b-0">
      <ul className="flex gap-1 overflow-x-auto p-2 md:flex-col md:overflow-visible">
        {languages.map((l) => (
          <li key={l.id}>
            <button
              type="button"
              onClick={() => onPick(l.id)}
              aria-pressed={l.id === active}
              aria-label={l.name}
              title={l.name}
              className={cx(
                "flex min-h-11 min-w-12 md:min-w-14 flex-col items-center justify-center rounded-[12px] px-2 py-1 md:w-full",
                l.id === active ? "bg-raised text-text" : "text-muted hover:bg-raised hover:text-text",
              )}
            >
              <span className="font-mono text-sm font-bold">{BADGE[l.id]}</span>
              {!l.ready && <span className="text-[11px]">drīz</span>}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

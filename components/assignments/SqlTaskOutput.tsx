"use client";

// SQL uzdevuma izvade: rezultātu tabulas un PostgreSQL kļūdas teksts.
import type { ReactNode } from "react";
import { SqlResultTable } from "@/components/compilo/SqlResultTable";
import type { OutputLine } from "@/components/compilo/useRunner";
import { cx } from "@/lib/cx";

export function SqlTaskOutput({ output, busy, empty }: { output: OutputLine[]; busy: boolean; empty: ReactNode }) {
  return (
    <div
      data-testid="sql-task-output"
      aria-live="polite"
      aria-busy={busy}
      className="min-h-16 rounded-[12px] bg-bg px-3 py-2 font-mono text-[13px] leading-[1.6] whitespace-pre-wrap break-words"
    >
      {output.length === 0 && <span className="text-muted">{busy ? "Izpilda." : empty}</span>}
      {output.map((line, i) =>
        line.stream === "table" ? (
          <SqlResultTable key={i} table={line.table} />
        ) : (
          <span key={i} className={cx(line.stream === "stderr" && "text-[var(--kirsis-ink)]", line.stream === "info" && "text-muted")}>
            {line.text}
          </span>
        ),
      )}
    </div>
  );
}

export function SqlEditorBox({ children }: { children: ReactNode }) {
  return <div className="flex h-40 overflow-hidden rounded-[12px]">{children}</div>;
}

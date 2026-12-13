"use client";

// Izvade pa labi: HTML priekšskatījums (tikai HTML), konsole un ievades lauks programmām, kas lasa ievadi.
import type { ReactNode } from "react";
import { MascotSlot } from "@/components/ui/MascotSlot";
import { cx } from "@/lib/cx";
import type { LanguageId } from "@/lib/compilo/languages";
import type { LoadProgress, OutputLine, RunState } from "@/components/compilo/useRunner";
import type { SqlSchema as Schema } from "@/lib/compilo/runner-sql";
import { SqlResultTable } from "@/components/compilo/SqlResultTable";
import { SqlSchema } from "@/components/compilo/SqlSchema";

const STATE_TEXT: Record<RunState, string> = {
  idle: "Vēl nav palaists",
  loading: "Ielādē",
  running: "Darbojas",
  finished: "Gatavs",
};

// Decimālie MB, kā ziņā "104 MB" (lib/compilo/runner-clang.ts).
const MB = 1_000_000;

function stateText(state: RunState, progress: LoadProgress | null, failed: boolean): string {
  if (state === "finished" && failed) return "Kļūda, skaties izvadi";
  if (state !== "loading" || !progress || progress.total <= 0) return STATE_TEXT[state];
  return `Ielādē ${Math.floor(progress.done / MB)} no ${Math.round(progress.total / MB)} MB`;
}

export function OutputPanel({
  lang,
  output,
  state,
  progress,
  failed,
  stdin,
  onStdin,
  onClear,
  preview,
  clearIcon,
  schema = null,
  sqlTools = null,
}: {
  lang: LanguageId;
  output: OutputLine[];
  state: RunState;
  progress: LoadProgress | null;
  failed: boolean;
  stdin: string;
  onStdin: (value: string) => void;
  onClear: () => void;
  preview: string | null;
  clearIcon: ReactNode;
  schema?: Schema | null;
  // SQL vēsture zem tabulām.
  sqlTools?: ReactNode;
}) {
  const isHtml = lang === "html";
  const isSql = lang === "sql";
  const OutputBox = isSql ? "div" : "pre";
  return (
    <section aria-label="Izvade" className="flex min-h-[45vh] min-w-0 shrink-0 flex-1 flex-col md:min-h-0">
      {isHtml && (
        <div className="flex min-h-0 flex-[3] flex-col border-b border-line/50">
          <h2 className="px-3 pt-2 pb-1 text-sm font-semibold text-muted">Priekšskatījums</h2>
          {/* Lietotāja HTML: sandbox bez allow-same-origin, CSP bez tīkla (lib/compilo/languages.ts). */}
          <iframe
            id="compilo-preview"
            title="HTML priekšskatījums"
            sandbox="allow-scripts"
            srcDoc={preview ?? ""}
            className="min-h-48 w-full flex-1 bg-white"
          />
        </div>
      )}
      {isSql && <SqlSchema schema={schema} />}
      {isSql && sqlTools}
      <div className="flex min-h-11 items-center gap-2 px-3 pt-2">
        <h2 className="text-sm font-semibold text-muted">{isHtml ? "Konsole" : "Izvade"}</h2>
        <span className="text-xs text-muted tabular-nums" aria-live="polite" data-state={state}>
          {stateText(state, progress, failed)}
        </span>
        <button
          type="button"
          onClick={onClear}
          className="ml-auto flex min-h-11 items-center gap-1 rounded-[12px] px-2 text-sm text-muted hover:bg-raised hover:text-text md:min-h-9"
        >
          {clearIcon} Notīrīt
        </button>
      </div>
      {/* SQL rezultātu tabulas nevar būt <pre> iekšā, tāpēc SQL izvade ir <div> ar to pašu izskatu. */}
      <OutputBox
        data-testid="compilo-output"
        className="min-h-24 flex-[2] overflow-auto px-3 pb-3 font-mono text-[13px] leading-[1.6] whitespace-pre-wrap break-words"
      >
        {output.length === 0 && (
          <span className="flex flex-col items-start gap-3 text-muted">
            {isSql ? "Spied \"Palaist\", un te parādīsies vaicājuma rezultāts." : "Spied \"Palaist\", un te parādīsies tas, ko programma izdrukā."}
            {!isHtml && <MascotSlot mood="kapuce" size={96} />}
          </span>
        )}
        {output.map((line, i) =>
          line.stream === "table" ? (
            <SqlResultTable key={i} table={line.table} />
          ) : (
          <span
            key={i}
            className={cx(line.stream === "stderr" && "text-[var(--kirsis-ink)]", line.stream === "info" && "text-muted")}
          >
            {line.text}
          </span>
          ),
        )}
      </OutputBox>
      {!isHtml && !isSql && (
        <label className="block border-t border-line/50 px-3 py-2">
          <span className="mb-1 block text-sm font-semibold text-muted">Ievade</span>
          <textarea
            value={stdin}
            onChange={(e) => onStdin(e.target.value)}
            rows={3}
            spellCheck={false}
            placeholder="Katra rinda ir viena atbilde uz input(), prompt(), fgets(STDIN), scanf vai cin."
            className="w-full resize-y rounded-[8px] bg-bg p-2 font-mono text-base md:text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        </label>
      )}
    </section>
  );
}

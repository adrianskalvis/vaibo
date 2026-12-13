"use client";

// Skolēnam: SQL uzdevums ar automātisku pārbaudi (BACKLOG 32, migrācija v40). Vaicājums izpildās pagaidu
// datubāzē ar skolotāja tabulām. "Pārbaudīt" sūta rezultātu, datubāze salīdzina un pareizu darbu iesniedz.
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, Database, Play } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { CodeEditor } from "@/components/compilo/CodeEditor";
import { SqlEditorBox, SqlTaskOutput } from "@/components/assignments/SqlTaskOutput";
import { useSqlTask } from "@/components/assignments/useSqlTask";
import { checkSqlAssignment } from "@/lib/actions/assignments";
import { reasonText, toCheckResult, type SqlCheckSetup } from "@/lib/compilo/sql-task";
import type { AssignmentView } from "@/lib/data/assignments";

type Verdict = { passed: boolean; text: string };

export function SqlSolveSheet({ slug, assignment, check }: { slug: string; assignment: AssignmentView; check: SqlCheckSetup }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" onClick={() => setOpen(true)}>
        <Database weight="fill" size={16} aria-hidden />
        Risināt SQL
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`SQL: ${assignment.title}`} size="lg">
        <SqlSolveForm slug={slug} assignmentId={assignment.id} check={check} />
      </Sheet>
    </>
  );
}

function SqlSolveForm({ slug, assignmentId, check }: { slug: string; assignmentId: string; check: SqlCheckSetup }) {
  const router = useRouter();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const task = useSqlTask(frameRef);
  const [query, setQuery] = useState("");
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [pending, start] = useTransition();
  const busy = pending || task.busy;

  const runQuery = () => {
    if (busy || !query.trim()) return;
    setVerdict(null);
    start(async () => {
      await task.execute(check.setup, query);
    });
  };

  const submit = () => {
    if (busy) return;
    setVerdict(null);
    if (!query.trim()) return setVerdict({ passed: false, text: "Ieraksti vaicājumu." });
    start(async () => {
      const outcome = await task.execute(check.setup, query);
      if (!outcome.ok) return setVerdict({ passed: false, text: "Vaicājumā ir kļūda. Izlabo to un pārbaudi vēlreiz." });
      const result = toCheckResult(outcome.table);
      if (!result.ok) return setVerdict({ passed: false, text: result.error });
      const res = await checkSqlAssignment(assignmentId, slug, { query, result: result.result });
      if (!res.ok || !res.data) return setVerdict({ passed: false, text: res.error ?? "Neizdevās pārbaudīt. Pamēģini vēlreiz." });
      if (!res.data.passed) return setVerdict({ passed: false, text: reasonText(res.data.reason) });
      setVerdict({ passed: true, text: "Pareizi, darbs iesniegts." });
      router.refresh();
    });
  };

  return (
    <div className="space-y-3 pb-3">
      {check.setup.trim() && (
        <details className="rounded-[12px] bg-raised px-3 py-2 text-sm">
          <summary className="min-h-11 cursor-pointer content-center font-semibold">Skolotāja tabulas (sākuma SQL)</summary>
          <pre className="mt-2 max-h-48 overflow-auto font-mono text-[13px] whitespace-pre-wrap break-words">{check.setup}</pre>
        </details>
      )}
      <p className="text-sm text-muted">{check.ordered ? "Rindu secība ir svarīga." : "Rindu secība nav svarīga."}</p>
      <SqlEditorBox>
        <CodeEditor value={query} onChange={setQuery} onRun={runQuery} label="Tavs vaicājums" />
      </SqlEditorBox>
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" size="md" onClick={runQuery} disabled={busy}>
          <Play weight="fill" size={16} aria-hidden />
          Izpildīt vaicājumu
        </Button>
        <Button size="md" onClick={submit} disabled={busy}>
          <CheckCircle weight="fill" size={16} aria-hidden />
          Pārbaudīt atbildi
        </Button>
      </div>
      {verdict && (
        <p
          data-testid="sql-verdict"
          role={verdict.passed ? "status" : "alert"}
          className={verdict.passed ? "text-[15px] font-semibold" : "text-[15px] font-semibold text-[var(--kirsis-ink)]"}
        >
          {verdict.text}
        </p>
      )}
      <SqlTaskOutput output={task.output} busy={task.busy} empty={'Spied "Izpildīt vaicājumu" vai Cmd/Ctrl+Enter, un te parādīsies rezultāts.'} />
      <p className="text-xs text-muted">Tavs vaicājums izpildās pagaidu datubāzē ar skolotāja tabulām.</p>
      {/* Smilškaste: tukša izcelsme, bez sīkdatnēm un bez piekļuves šai lapai. */}
      <iframe ref={frameRef} src="/compilo-runner" sandbox="allow-scripts" title="SQL smilškaste" className="hidden" onLoad={task.onFrameLoad} />
    </div>
  );
}

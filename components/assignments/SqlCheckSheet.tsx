"use client";

// Skolotājam: SQL pārbaude uzdevumam (BACKLOG 32, migrācija v40). Pārlūks izpilda sākuma SQL un pareizo
// vaicājumu pagaidu datubāzē un sūta gaidīto rezultātu. Pats vaicājums netiek glabāts, tikai rezultāts.
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Database } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { CodeEditor } from "@/components/compilo/CodeEditor";
import { SqlResultTable } from "@/components/compilo/SqlResultTable";
import { SqlEditorBox, SqlTaskOutput } from "@/components/assignments/SqlTaskOutput";
import { useSqlTask } from "@/components/assignments/useSqlTask";
import { clearSqlCheck, getSqlExpected, setSqlCheck } from "@/lib/actions/assignments";
import { toCheckResult, type CheckResult } from "@/lib/compilo/sql-task";
import type { AssignmentView } from "@/lib/data/assignments";

export function SqlCheckSheet({ slug, assignment }: { slug: string; assignment: AssignmentView }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <Database weight="fill" size={16} aria-hidden />
        {assignment.sqlCheck ? "Labot SQL pārbaudi" : "Pielikt SQL pārbaudi"}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`SQL pārbaude: ${assignment.title}`} size="lg">
        <SqlCheckForm slug={slug} assignment={assignment} onDone={() => setOpen(false)} />
      </Sheet>
    </>
  );
}

function SqlCheckForm({ slug, assignment, onDone }: { slug: string; assignment: AssignmentView; onDone: () => void }) {
  const router = useRouter();
  const frameRef = useRef<HTMLIFrameElement>(null);
  const task = useSqlTask(frameRef);
  const [setup, setSetup] = useState(assignment.sqlCheck?.setup ?? "");
  const [solution, setSolution] = useState("");
  const [ordered, setOrdered] = useState(assignment.sqlCheck?.ordered ?? false);
  const [saved, setSaved] = useState<CheckResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const hasCheck = assignment.sqlCheck !== null;
  const busy = pending || task.busy;

  useEffect(() => {
    if (!hasCheck) return;
    let alive = true;
    getSqlExpected(assignment.id).then((res) => {
      if (alive && res.ok) setSaved(res.data?.expected ?? null);
    });
    return () => {
      alive = false;
    };
  }, [assignment.id, hasCheck]);

  const save = () => {
    if (busy) return;
    setError(null);
    setStatus(null);
    if (!solution.trim()) return setError("Ieraksti pareizo vaicājumu.");
    start(async () => {
      const outcome = await task.execute(setup, solution);
      if (!outcome.ok) return setError("Pārbaude nav saglabāta. SQL kļūda ir zemāk.");
      const result = toCheckResult(outcome.table);
      if (!result.ok) return setError(result.error);
      const res = await setSqlCheck(assignment.id, slug, { setup, expected: result.result, ordered });
      if (!res.ok) return setError(res.error ?? "Neizdevās saglabāt. Pamēģini vēlreiz.");
      setSaved(result.result);
      setStatus("Pārbaude saglabāta. Skolēni redz pogu \"Risināt SQL\".");
      router.refresh();
    });
  };

  const remove = () => {
    setError(null);
    setStatus(null);
    start(async () => {
      const res = await clearSqlCheck(assignment.id, slug);
      if (!res.ok) return setError(res.error ?? "Neizdevās noņemt. Pamēģini vēlreiz.");
      router.refresh();
      onDone();
    });
  };

  return (
    <div className="space-y-3 pb-3">
      <p className="text-sm text-muted">Vaibo salīdzina skolēna rezultātu ar tava vaicājuma rezultātu. Ja sakrīt, darbs iesniedzas pats.</p>
      <p className="text-sm font-medium">Sākuma SQL (tabulas un dati)</p>
      <SqlEditorBox>
        <CodeEditor value={setup} onChange={setSetup} onRun={save} label="Sākuma SQL" />
      </SqlEditorBox>
      <p className="text-sm font-medium">Pareizais vaicājums</p>
      <SqlEditorBox>
        <CodeEditor value={solution} onChange={setSolution} onRun={save} label="Pareizais vaicājums" />
      </SqlEditorBox>
      <label className="flex min-h-11 items-center gap-2 text-[15px]">
        <input type="checkbox" checked={ordered} onChange={(e) => setOrdered(e.target.checked)} className="size-5 accent-[var(--accent)]" />
        <span>Rindu secība ir svarīga</span>
      </label>
      <div className="flex flex-wrap gap-2">
        <Button size="md" onClick={save} disabled={busy}>
          {busy ? "Pārbauda" : "Saglabāt pārbaudi"}
        </Button>
        {hasCheck && (
          <Button variant="dangerSoft" size="md" onClick={remove} disabled={busy}>
            Noņemt pārbaudi
          </Button>
        )}
      </div>
      {error && (
        <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
      {status && !error && (
        <p className="text-sm font-semibold" role="status">
          {status}
        </p>
      )}
      <SqlTaskOutput output={task.output} busy={task.busy} empty={'Spied "Saglabāt pārbaudi", un te parādīsies pareizā vaicājuma rezultāts.'} />
      {saved && (
        <div data-testid="sql-expected">
          <p className="text-sm font-medium">Saglabātais gaidītais rezultāts</p>
          <div className="font-mono text-[13px]">
            <SqlResultTable table={{ ...saved, total: saved.rows.length, ms: null }} />
          </div>
        </div>
      )}
      <p className="text-xs text-muted">Vaicājumi izpildās pagaidu datubāzē šajā pārlūkā. Tava Compilo datubāze netiek skarta.</p>
      {/* Smilškaste: tukša izcelsme, bez sīkdatnēm un bez piekļuves šai lapai. */}
      <iframe ref={frameRef} src="/compilo-runner" sandbox="allow-scripts" title="SQL smilškaste" className="hidden" onLoad={task.onFrameLoad} />
    </div>
  );
}

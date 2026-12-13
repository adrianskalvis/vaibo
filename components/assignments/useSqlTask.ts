"use client";

// SQL uzdevuma izpilde Compilo smilškastē (BACKLOG 32). Katrai izpildei pagaidu datubāze:
// vispirms reset-sql, tad sākuma SQL un vaicājums vienā palaišanā. Skolēna Compilo datubāzi tas neskar,
// jo šis ir cits iframe ar savu darbinieku.
import { useCallback, useEffect, useRef, type RefObject } from "react";
import { useRunner } from "@/components/compilo/useRunner";
import { composeSql, runOutcome, type RunOutcome } from "@/lib/compilo/sql-task";

export function useSqlTask(frameRef: RefObject<HTMLIFrameElement | null>) {
  const runner = useRunner(frameRef);
  const waiter = useRef<((outcome: RunOutcome) => void) | null>(null);
  const { state, output, failed, resetSql, run } = runner;

  useEffect(() => {
    if (state !== "finished" || !waiter.current) return;
    const resolve = waiter.current;
    waiter.current = null;
    resolve(runOutcome(output, failed));
  }, [state, output, failed]);

  // Iepriekšējā izpilde, kas vēl nav beigusies, beidzas ar kļūdu: smilškaste to aptur.
  const execute = useCallback(
    (setup: string, query: string) =>
      new Promise<RunOutcome>((resolve) => {
        waiter.current?.({ ok: false, error: "Apturēts." });
        waiter.current = resolve;
        resetSql();
        run("sql", composeSql(setup, query), "");
      }),
    [resetSql, run],
  );

  useEffect(() => () => waiter.current?.({ ok: false, error: "Apturēts." }), []);

  const busy = state === "loading" || state === "running";
  return { onFrameLoad: runner.onFrameLoad, output, busy, execute };
}

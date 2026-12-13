"use client";

// Saziņa ar Compilo smilškasti (/compilo-runner iframe). Ziņas pieņem tikai no šī iframe loga.
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { LanguageId } from "@/lib/compilo/languages";
import { parseSqlSchema, parseSqlTable, SQL_MAX_DUMP_CHARS, SQL_MAX_SNAPSHOT_BYTES, type SqlSchema, type SqlTable } from "@/lib/compilo/runner-sql";

export type OutputLine = { stream: "stdout" | "stderr" | "info"; text: string } | { stream: "table"; text: ""; table: SqlTable };
// dump: pg_dump teksts pēc "Eksportēt .sql", citādi null.
export type SqlResult = { schema: SqlSchema; snapshot: Blob | null; dump: string | null };
export type RunState = "idle" | "loading" | "running" | "finished";
export type LoadProgress = { done: number; total: number };

type RunnerMessage =
  | { type: "ready" }
  | { type: "loading"; id: number; what: string }
  | { type: "progress"; id: number; done: number; total: number }
  | { type: "started"; id: number }
  | { type: "out"; id: number; stream: "stdout" | "stderr" | "info"; text: string }
  | { type: "table"; id: number; table: SqlTable }
  | { type: "sql"; id: number; schema: SqlSchema; snapshot: Blob | null; dump: string | null }
  | { type: "exit"; id: number; ok: boolean }
  | { type: "done" | "timeout" | "stopped"; id: number };

const MAX_OUTPUT_CHARS = 200_000;
// Ekrāna lasītājs dzird ielādes gaitu reizi 25 MB (104 MB kompilatoram tie ir 4 paziņojumi).
const PROGRESS_STEP = 25_000_000;

// Ielādes rinda vajadzīga tikai ielādes laikā. Pēc tās izvadē paliek tikai programmas teksts.
function withoutText(lines: OutputLine[], text: string): OutputLine[] {
  return lines.flatMap((line) => {
    if (line.stream !== "info" || !line.text.startsWith(text)) return [line];
    const rest = line.text.slice(text.length);
    return rest ? [{ stream: line.stream, text: rest }] : [];
  });
}
const FLUSH_MS = 50;

function mergeLines(prev: OutputLine[], lines: OutputLine[]): OutputLine[] {
  const next = [...prev];
  for (const line of lines) {
    const last = next[next.length - 1];
    if (last && last.stream === line.stream && last.stream !== "table" && line.stream !== "table")
      next[next.length - 1] = { stream: last.stream, text: last.text + line.text };
    else next.push(line);
  }
  return next;
}

export function useRunner(frameRef: RefObject<HTMLIFrameElement | null>, onSql?: (result: SqlResult) => void) {
  const onSqlRef = useRef(onSql);
  useEffect(() => {
    onSqlRef.current = onSql;
  }, [onSql]);
  const [output, setOutput] = useState<OutputLine[]>([]);
  const [state, setState] = useState<RunState>("idle");
  // C un C++ kompilatora ielāde baitos (104 MB), citām valodām null.
  const [progress, setProgress] = useState<LoadProgress | null>(null);
  // Programma beidzās ar kļūdu, kompilācija neizdevās vai pārsniegts laiks.
  const [failed, setFailed] = useState(false);
  const loadingText = useRef<string | null>(null);
  const runId = useRef(0);
  // Tabulas un momentuzņēmumu pieņem tikai SQL palaišanai.
  const runLang = useRef<LanguageId | null>(null);
  const size = useRef(0);
  // Smilškaste var vēl ielādēties (piemēram, pēc pogas "Palaist" čatā). Līdz tam palaišana gaida rindā.
  const ready = useRef(false);
  const pending = useRef<object | null>(null);

  const post = useCallback(
    (message: object) => {
      const target = frameRef.current?.contentWindow;
      if (!ready.current || !target) {
        pending.current = message;
        return;
      }
      target.postMessage(message, "*");
    },
    [frameRef],
  );

  const onFrameLoad = useCallback(() => {
    ready.current = true;
    if (pending.current) {
      frameRef.current?.contentWindow?.postMessage(pending.current, "*");
      pending.current = null;
    }
  }, [frameRef]);

  // Izvade nāk ziņu pa ziņai. Tās krāj un ieliek lapā reizi 50 ms, blakus esošas viena veida rindas apvieno.
  const batch = useRef<OutputLine[]>([]);
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flush = useCallback(() => {
    flushTimer.current = null;
    const lines = batch.current;
    batch.current = [];
    if (lines.length) setOutput((prev) => mergeLines(prev, lines));
  }, []);

  const append = useCallback(
    (line: OutputLine) => {
      if (size.current > MAX_OUTPUT_CHARS) return;
      size.current += line.stream === "table" ? line.table.rows.reduce((n, r) => n + r.join("").length, 0) : line.text.length;
      const capped = size.current > MAX_OUTPUT_CHARS ? { stream: "info" as const, text: "Izvade pārsniedz 200 000 zīmju. Tālāk to nerādām.\n" } : line;
      batch.current.push(capped);
      if (!flushTimer.current) flushTimer.current = setTimeout(flush, FLUSH_MS);
    },
    [flush],
  );

  const dropLoadingLine = useCallback(() => {
    const text = loadingText.current;
    if (!text) return;
    loadingText.current = null;
    batch.current = withoutText(batch.current, text);
    setOutput((prev) => withoutText(prev, text));
  }, []);

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (!frameRef.current || event.source !== frameRef.current.contentWindow) return;
      const msg = event.data as RunnerMessage;
      if (!msg || typeof msg !== "object" || !("type" in msg)) return;
      if (msg.type === "ready") return onFrameLoad();
      if (msg.id !== runId.current) return;
      if (msg.type === "loading") {
        setState("loading");
        loadingText.current = `Ielādē ${msg.what}. Pirmā reize ir lēnāka.\n`;
        append({ stream: "info", text: loadingText.current });
      } else if (msg.type === "progress") {
        setProgress((prev) =>
          msg.done >= msg.total
            ? null
            : prev && Math.floor(prev.done / PROGRESS_STEP) === Math.floor(msg.done / PROGRESS_STEP)
              ? prev
              : { done: msg.done, total: msg.total },
        );
      } else if (msg.type === "started") {
        setProgress(null);
        dropLoadingLine();
        setState("running");
      } else if (msg.type === "out")
        append({ stream: msg.stream === "stderr" ? "stderr" : msg.stream === "info" ? "info" : "stdout", text: String(msg.text) });
      else if (msg.type === "table" && runLang.current === "sql") {
        const table = parseSqlTable(msg.table);
        if (table) append({ stream: "table", text: "", table });
      } else if (msg.type === "sql" && runLang.current === "sql") {
        const schema = parseSqlSchema(msg.schema);
        const snapshot = msg.snapshot instanceof Blob && msg.snapshot.size <= SQL_MAX_SNAPSHOT_BYTES ? msg.snapshot : null;
        const dump = typeof msg.dump === "string" && msg.dump.length <= SQL_MAX_DUMP_CHARS ? msg.dump : null;
        if (schema) onSqlRef.current?.({ schema, snapshot, dump });
      }
      else if (msg.type === "exit") {
        // Pēdējā tabula lapā nonāk tajā pašā atjauninājumā, kurā state kļūst "finished" (SQL uzdevuma pārbaude to lasa).
        if (flushTimer.current) {
          clearTimeout(flushTimer.current);
          flush();
        }
        dropLoadingLine();
        setFailed(!msg.ok);
        setState("finished");
      } else if (msg.type === "timeout") {
        append({ stream: "stderr", text: "Apturēts: programma darbojās ilgāk par 10 sekundēm.\n" });
        setFailed(true);
        setState("finished");
      } else if (msg.type === "stopped") {
        append({ stream: "info", text: "Apturēts.\n" });
        setState("finished");
      } else if (msg.type === "done") setState("finished");
    }
    window.addEventListener("message", onMessage);
    // Ja smilškaste ielādējās pirms React, tā atbild uz "ping" ar "ready".
    frameRef.current?.contentWindow?.postMessage({ type: "ping" }, "*");
    return () => window.removeEventListener("message", onMessage);
  }, [frameRef, append, flush, onFrameLoad, dropLoadingLine]);

  const run = useCallback(
    (lang: LanguageId, code: string, stdin: string, snapshot: Blob | null = null, dump = false) => {
      runId.current += 1;
      runLang.current = lang;
      size.current = 0;
      batch.current = [];
      setOutput([]);
      setProgress(null);
      setFailed(false);
      loadingText.current = null;
      setState("loading");
      post({ type: "run", id: runId.current, lang, code, stdin, snapshot, dump });
    },
    [post],
  );

  const stop = useCallback(() => {
    if (pending.current) {
      pending.current = null;
      setState("finished");
      return;
    }
    post({ type: "stop", id: runId.current });
  }, [post]);

  const clear = useCallback(() => {
    size.current = 0;
    batch.current = [];
    setOutput([]);
  }, []);

  const resetSql = useCallback(() => post({ type: "reset-sql" }), [post]);

  return { output, state, progress, failed, run, stop, clear, append, setState, onFrameLoad, resetSql };
}

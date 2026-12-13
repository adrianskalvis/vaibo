"use client";

// Saziņa ar Compilo smilškasti (/compilo-runner iframe). Ziņas pieņem tikai no šī iframe loga.
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { LanguageId } from "@/lib/compilo/languages";

export type OutputLine = { stream: "stdout" | "stderr" | "info"; text: string };
export type RunState = "idle" | "loading" | "running" | "finished";

type RunnerMessage =
  | { type: "ready" }
  | { type: "loading"; id: number; what: string }
  | { type: "started"; id: number }
  | { type: "out"; id: number; stream: "stdout" | "stderr"; text: string }
  | { type: "exit"; id: number; ok: boolean }
  | { type: "done" | "timeout" | "stopped"; id: number };

const MAX_OUTPUT_CHARS = 200_000;
const FLUSH_MS = 50;

function mergeLines(prev: OutputLine[], lines: OutputLine[]): OutputLine[] {
  const next = [...prev];
  for (const line of lines) {
    const last = next[next.length - 1];
    if (last && last.stream === line.stream) next[next.length - 1] = { stream: last.stream, text: last.text + line.text };
    else next.push(line);
  }
  return next;
}

export function useRunner(frameRef: RefObject<HTMLIFrameElement | null>) {
  const [output, setOutput] = useState<OutputLine[]>([]);
  const [state, setState] = useState<RunState>("idle");
  const runId = useRef(0);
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
      size.current += line.text.length;
      const capped = size.current > MAX_OUTPUT_CHARS ? { stream: "info" as const, text: "Izvade pārsniedz 200 000 zīmju. Tālāk to nerādām.\n" } : line;
      batch.current.push(capped);
      if (!flushTimer.current) flushTimer.current = setTimeout(flush, FLUSH_MS);
    },
    [flush],
  );

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (!frameRef.current || event.source !== frameRef.current.contentWindow) return;
      const msg = event.data as RunnerMessage;
      if (!msg || typeof msg !== "object" || !("type" in msg)) return;
      if (msg.type === "ready") return onFrameLoad();
      if (msg.id !== runId.current) return;
      if (msg.type === "loading") {
        setState("loading");
        append({ stream: "info", text: `Ielādē ${msg.what}. Pirmā reize aizņem dažas sekundes.\n` });
      } else if (msg.type === "started") setState("running");
      else if (msg.type === "out") append({ stream: msg.stream === "stderr" ? "stderr" : "stdout", text: String(msg.text) });
      else if (msg.type === "exit") setState("finished");
      else if (msg.type === "timeout") {
        append({ stream: "stderr", text: "Apturēts: programma darbojās ilgāk par 10 sekundēm.\n" });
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
  }, [frameRef, append, onFrameLoad]);

  const run = useCallback(
    (lang: LanguageId, code: string, stdin: string) => {
      runId.current += 1;
      size.current = 0;
      batch.current = [];
      setOutput([]);
      setState("loading");
      post({ type: "run", id: runId.current, lang, code, stdin });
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

  return { output, state, run, stop, clear, append, setState, onFrameLoad };
}

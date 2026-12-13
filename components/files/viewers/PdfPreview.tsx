"use client";

import { useEffect, useRef, useState } from "react";
import { plural } from "@/lib/format";
import { LoadFailed, Loading } from "./states";
import { readBytes, useFileContent } from "./useFileContent";

// Vairāk lapu skatītājs nerāda: 10 MB PDF var būt simtiem lapu, katra ir canvas atmiņā.
const MAX_PAGES = 30;
const PAGE_WIDTH = 720;
// Viena canvas ne lielāka par 16 miljoniem pikseļu: ļoti gara lapa (900x200000) citādi nogāztu cilni.
const MAX_CANVAS_PIXELS = 16_000_000;

type Rendered = { pages: number; shown: number } | "error" | null;

// PDF ar pdf.js uz canvas (punkts 27). Pārlūka PDF spraudni nelieto: tas neiet telefonā, un CSP aizliedz
// object un iframe. pdf.js strādā savā Web Worker, PDF skripti un formas netiek izpildīti (enableScripting nav).
export function PdfPreview({ url }: { url: string }) {
  const load = useFileContent(url, readBytes);
  const host = useRef<HTMLDivElement>(null);
  const [rendered, setRendered] = useState<{ url: string; result: Rendered } | null>(null);

  useEffect(() => {
    if (load.state !== "ready" || !host.current) return;
    const target = host.current;
    let cancelled = false;
    let destroy: (() => Promise<void>) | null = null;

    (async () => {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerPort ??= new Worker(new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url), {
        type: "module",
      });
      // pdf.js pārņem buferi, tāpēc dod kopiju: atkārtota renderēšana (React Strict Mode) saņem veselu failu.
      const task = pdfjs.getDocument({ data: load.value.slice(), enableXfa: false, stopAtErrors: false });
      destroy = () => task.destroy();
      const doc = await task.promise;
      const shown = Math.min(doc.numPages, MAX_PAGES);
      target.replaceChildren();
      for (let n = 1; n <= shown && !cancelled; n++) {
        const page = await doc.getPage(n);
        const base = page.getViewport({ scale: 1 });
        const wanted = (PAGE_WIDTH / base.width) * Math.min(window.devicePixelRatio || 1, 2);
        const fits = Math.sqrt(MAX_CANVAS_PIXELS / (base.width * base.height));
        const viewport = page.getViewport({ scale: Math.min(wanted, fits) });
        const canvas = document.createElement("canvas");
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.className = "mx-auto mb-3 block w-full max-w-[720px] rounded-[8px] bg-white";
        canvas.setAttribute("role", "img");
        canvas.setAttribute("aria-label", `${n}. lapa`);
        target.appendChild(canvas);
        await page.render({ canvas, viewport }).promise;
      }
      if (!cancelled) setRendered({ url, result: { pages: doc.numPages, shown } });
    })().catch((err: unknown) => {
      if (cancelled) return;
      console.error("PdfPreview", err instanceof Error ? err.message : err);
      setRendered({ url, result: "error" });
    });

    return () => {
      cancelled = true;
      void destroy?.();
    };
  }, [load, url]);

  if (load.state === "loading") return <Loading />;
  if (load.state === "error") return <LoadFailed />;
  const result = rendered?.url === url ? rendered.result : null;
  if (result === "error") return <LoadFailed />;

  return (
    <div className="pb-4">
      {result === null && <Loading />}
      {result !== null && (
        <p className="mb-2 text-sm text-muted" data-testid="pdf-pages">
          {result.pages} {plural(result.pages, "lapa", "lapas")}
          {result.shown < result.pages && `, te redzamas pirmās ${result.shown}`}
        </p>
      )}
      <div ref={host} className="rounded-[12px] bg-raised p-3" data-testid="pdf-view" />
    </div>
  );
}

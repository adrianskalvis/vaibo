"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, Copy, Play, WarningCircle } from "@phosphor-icons/react";
import { cx } from "@/lib/cx";
import { afterLoad } from "@/lib/after-load";
import { findLanguage, languageFromFence } from "@/lib/compilo/languages";
import { writeHandoff } from "@/lib/compilo/handoff";

const COPIED_MS = 1500;

type CopyState = "idle" | "copied" | "failed";

const COPY_LABEL: Record<CopyState, string> = {
  idle: "Kopēt",
  copied: "Nokopēts",
  failed: "Nenokopējās",
};

const COPY_ARIA: Record<CopyState, string> = {
  idle: "Kopēt kodu",
  copied: "Kods nokopēts",
  failed: "Kods nenokopējās. Iezīmē to un nokopē ar Ctrl+C.",
};

type Highlighted = { code: string; lang: string | null; html: string };

// Iekrāsošana ielādējas atsevišķi. Līdz tam (un ja ielāde neizdodas) redz parastu tekstu.
function useHighlight(code: string, lang: string | null) {
  const [result, setResult] = useState<Highlighted | null>(null);
  useEffect(() => {
    let alive = true;
    // Iekrāsošana (~28 KB) sākas pēc lapas ielādes, lai telefonā nedalītu tīklu ar pirmo attēlu (punkts 34).
    const cancel = afterLoad(() => {
      import("@/lib/code/highlight")
        .then(({ highlightCode }) => {
          const html = highlightCode(code, lang);
          if (alive && html !== null) setResult({ code, lang, html });
        })
        .catch(() => {
          // Neielādējās iekrāsošanas fails (piemēram, tīkls). Kods paliek redzams bez krāsām.
        });
    });
    return () => {
      alive = false;
      cancel();
    };
  }, [code, lang]);
  return result && result.code === code && result.lang === lang ? result.html : null;
}

function useCopy(code: string) {
  const [state, setState] = useState<CopyState>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  async function copy() {
    let next: CopyState = "copied";
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      next = "failed"; // pārlūks liedza pieeju starpliktuvei, lietotājs redz "Nenokopējās"
    }
    setState(next);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setState("idle"), COPIED_MS);
  }
  return { state, copy };
}

// `tall`: failu skatītājā bloks aizņem visu loga augstumu, nevis 24 rindas.
export function CodeBlock({ code, lang, label: title, tall = false }: { code: string; lang: string | null; label?: string; tall?: boolean }) {
  const html = useHighlight(code, lang);
  const { state, copy } = useCopy(code);
  const label = title ?? (lang ? lang.toLowerCase() : "kods");
  const Icon = state === "copied" ? CheckCircle : state === "failed" ? WarningCircle : Copy;
  const router = useRouter();
  // Vaibo Compilo (BACKLOG 31): kodu valodā, ko Compilo jau palaiž, var atvērt ar pogu "Palaist".
  const runnable = findLanguage(languageFromFence(lang));
  function openInCompilo() {
    if (!runnable) return;
    writeHandoff({ language: runnable.id, code });
    router.push(`/compilo?valoda=${runnable.id}`);
  }

  return (
    <figure className="code-block my-1 max-w-full overflow-hidden rounded-[12px]">
      <figcaption className="flex items-center justify-between pr-1 pl-4 text-xs text-muted">
        <span className="font-mono">{label}</span>
        <span className="flex items-center">
        {runnable?.ready && (
          <button
            type="button"
            onClick={openInCompilo}
            aria-label={`Palaist Vaibo Compilo, ${runnable.name}`}
            className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-[8px] px-3 font-semibold hover:text-text"
          >
            <Play weight="fill" size={16} aria-hidden />
            Palaist
          </button>
        )}
        <button
          type="button"
          onClick={copy}
          aria-label={COPY_ARIA[state]}
          className={cx(
            "inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-[8px] px-3 font-semibold hover:text-text",
            state === "copied" && "text-[var(--zale-ink)]",
            state === "failed" && "text-[var(--kirsis-ink)]",
          )}
        >
          <Icon weight="fill" size={16} aria-hidden />
          {COPY_LABEL[state]}
        </button>
        </span>
      </figcaption>
      <span className="sr-only" aria-live="polite">
        {state === "idle" ? "" : COPY_ARIA[state]}
      </span>
      <pre
        className={cx(
          "thin-scroll overflow-auto px-4 pb-3 font-mono text-[13px] leading-[1.5]",
          tall ? "max-h-[70dvh]" : "max-h-[calc(24lh+12px)]",
        )}
      >
        {html === null ? (
          <code>{code}</code>
        ) : (
          // hljs aizvieto visas HTML rakstzīmes pats, atstāj tikai savus <span class="hljs-*">.
          <code dangerouslySetInnerHTML={{ __html: html }} />
        )}
      </pre>
    </figure>
  );
}

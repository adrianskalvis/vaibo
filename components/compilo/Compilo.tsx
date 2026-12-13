"use client";

// Vaibo Compilo (BACKLOG 31): valodas pa kreisi, redaktors vidū, izvade pa labi (telefonā viens zem otra).
// Kods izpildās smilškastē /compilo-runner (iframe bez allow-same-origin), HTML priekšskatījums ir otrs iframe.
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Play, Stop, Trash, FloppyDisk, ShareNetwork, Check } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { ReportButton } from "@/components/ReportButton";
import { CodeEditor } from "@/components/compilo/CodeEditor";
import { LanguageList } from "@/components/compilo/LanguageList";
import { OutputPanel } from "@/components/compilo/OutputPanel";
import { useRunner, type SqlResult } from "@/components/compilo/useRunner";
import { deleteSqlSnapshot, loadSqlSnapshot, saveSqlSnapshot } from "@/lib/compilo/sql-store";
import type { SqlSchema } from "@/lib/compilo/runner-sql";
import { findLanguage, LANGUAGES, previewDocument, type LanguageId } from "@/lib/compilo/languages";
import { readHandoff } from "@/lib/compilo/handoff";
import { saveSnippet, setSnippetShared } from "@/lib/actions/compilo";
import type { Snippet } from "@/lib/data/compilo";

const DRAFT_KEY = "compilo:draft:";
const PREVIEW_DELAY_MS = 500;

// owner: lietotāja id vai "viesis". Pēc tā IndexedDB glabā katra konta SQL datubāzi atsevišķi.
type Props = { signedIn: boolean; owner: string; initial: Snippet | null; initialLanguage: LanguageId | null };

function loadDraft(id: LanguageId): string {
  const lang = findLanguage(id)!;
  try {
    return localStorage.getItem(DRAFT_KEY + id) ?? lang.example;
  } catch {
    return lang.example;
  }
}

export function Compilo({ signedIn, owner, initial, initialLanguage }: Props) {
  const startLang = (initial ? (initial.language as LanguageId) : initialLanguage) ?? "python";
  const [lang, setLang] = useState<LanguageId>(startLang);
  const [code, setCode] = useState(initial?.code ?? findLanguage(startLang)!.example);
  const [stdin, setStdin] = useState(initial?.stdin ?? "Vaibiņš");
  const [preview, setPreview] = useState<string | null>(null);
  const [snippet, setSnippet] = useState(initial);
  const [status, setStatus] = useState<string | null>(null);
  // Svešs kods (kopīgota saite vai čats) netiek palaists pats: HTML priekšskatījums tikai pēc "Palaist" vai labošanas.
  const [trusted, setTrusted] = useState(!initial || initial.isMine);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [schema, setSchema] = useState<SqlSchema | null>(null);
  const foreignSql = useRef(false);
  const onSql = useCallback(
    ({ schema: next, snapshot }: SqlResult) => {
      setSchema(next);
      // Svešs SQL (kopīgota saite) darbojas pagaidu datubāzē un lietotāja datubāzi nemaina.
      if (snapshot && !foreignSql.current) saveSqlSnapshot(owner, snapshot).catch(() => setStatus("Datubāzi neizdevās saglabāt šajā pārlūkā."));
    },
    [owner],
  );
  const runner = useRunner(frameRef, onSql);
  const language = findLanguage(lang)!;

  // Pirmajā ielādē: kods no čata pogas "Palaist" vai iepriekšējais melnraksts.
  const restored = useRef(false);
  useEffect(() => {
    // React izstrādes režīmā efektu palaiž divreiz, bet nodošanu var nolasīt tikai vienreiz.
    if (initial || restored.current) return;
    restored.current = true;
    const handoff = readHandoff();
    // sessionStorage un localStorage ir tikai pārlūkā, tāpēc vērtību ieliek pēc hidratācijas.
    setLang(handoff ? handoff.language : startLang);
    setTrusted(!handoff);
    setCode(handoff ? handoff.code : loadDraft(startLang));
    // Tikai pirmajā ielādē.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateCode = useCallback(
    (next: string) => {
      setCode(next);
      setTrusted(true);
      if (!snippet || snippet.isMine) {
        try {
          localStorage.setItem(DRAFT_KEY + lang, next);
        } catch {
          // Privātā režīmā melnraksts netiek glabāts, kods paliek lapā.
        }
      }
    },
    [lang, snippet],
  );

  const run = useCallback(() => {
    if (!language.ready) return;
    setTrusted(true);
    if (lang === "html") {
      runner.clear();
      setPreview(previewDocument(code));
      runner.setState("finished");
      return;
    }
    if (lang === "sql") {
      runSql(code);
      return;
    }
    runner.run(lang, code, stdin);
    // runSql ir zemāk un mainās kopā ar runner un owner.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, lang, language.ready, runner, stdin]);

  // SQL: smilškaste saņem saglabāto datubāzi katru reizi, jo pēc apturēšanas darbinieks sāk no jauna.
  function runSql(sql: string) {
    if (snippet && !snippet.isMine) {
      if (!foreignSql.current) runner.resetSql();
      foreignSql.current = true;
      runner.run("sql", sql, "", null);
      return;
    }
    if (foreignSql.current) runner.resetSql();
    foreignSql.current = false;
    loadSqlSnapshot(owner)
      .catch(() => null)
      .then((snapshot) => runner.run("sql", sql, "", snapshot));
  }

  // Atverot SQL, sānjosla uzreiz parāda saglabātās tabulas.
  const schemaLoaded = useRef(false);
  useEffect(() => {
    if (lang !== "sql" || schemaLoaded.current) return;
    schemaLoaded.current = true;
    runSql("");
    // Tikai pirmo reizi, kad atver SQL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  async function resetSql() {
    if (!window.confirm("Izdzēst visas tabulas un datus šajā SQL datubāzē?")) return;
    runner.resetSql();
    runner.clear();
    await deleteSqlSnapshot(owner).catch(() => undefined);
    setSchema(null);
    schemaLoaded.current = false;
    runSql("");
    schemaLoaded.current = true;
    setStatus("Datubāze atiestatīta.");
  }

  // HTML priekšskatījums atjaunojas pats, kad raksti.
  useEffect(() => {
    if (lang !== "html" || !trusted) return;
    const timer = setTimeout(() => setPreview(previewDocument(code)), PREVIEW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [code, lang, trusted]);

  // HTML priekšskatījuma console.log nāk uz izvadi.
  useEffect(() => {
    function onPreview(event: MessageEvent) {
      const frame = document.getElementById("compilo-preview") as HTMLIFrameElement | null;
      if (!frame || event.source !== frame.contentWindow) return;
      const data = event.data as { compiloPreview?: boolean; stream?: string; text?: string };
      if (!data?.compiloPreview) return;
      runner.append({ stream: data.stream === "stderr" ? "stderr" : "stdout", text: String(data.text ?? "") });
    }
    window.addEventListener("message", onPreview);
    return () => window.removeEventListener("message", onPreview);
  }, [runner]);

  function pickLanguage(next: LanguageId) {
    if (next === lang) return;
    runner.stop();
    runner.clear();
    setPreview(null);
    setSnippet(null);
    setStatus(null);
    setTrusted(true);
    setLang(next);
    setCode(loadDraft(next));
    if (typeof window !== "undefined") window.history.replaceState(null, "", `/compilo?valoda=${next}`);
  }

  function resetExample() {
    updateCode(language.example);
  }

  async function save() {
    const title = snippet?.isMine ? snippet.title : window.prompt("Kā nosauksi šo kodu?", `${language.name} piemērs`);
    if (!title) return;
    setStatus("Saglabā...");
    const result = await saveSnippet({ id: snippet?.isMine ? snippet.id : null, language: lang, title, code, stdin });
    if (!result.ok || !result.data) return setStatus(result.error ?? "Neizdevās saglabāt. Pamēģini vēlreiz.");
    const saved = { id: result.data.id, title, language: lang, code, stdin, isShared: snippet?.isMine ? snippet.isShared : false, isMine: true, author: null };
    setSnippet(saved);
    window.history.replaceState(null, "", `/compilo?k=${saved.id}`);
    setStatus("Saglabāts pie taviem koda gabaliem.");
  }

  async function share() {
    if (!snippet?.isMine) return setStatus("Vispirms saglabā kodu, tad vari dalīties.");
    if (!snippet.isShared) {
      const result = await setSnippetShared({ id: snippet.id, shared: true });
      if (!result.ok) return setStatus(result.error ?? "Neizdevās dalīties. Pamēģini vēlreiz.");
      setSnippet({ ...snippet, isShared: true });
    }
    const link = `${window.location.origin}/compilo?k=${snippet.id}`;
    try {
      await navigator.clipboard.writeText(link);
      setStatus("Saite nokopēta. To var atvērt arī bez konta.");
    } catch {
      setStatus(`Saite: ${link}`);
    }
  }

  const busy = runner.state === "loading" || runner.state === "running";

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row md:overflow-hidden">
      <LanguageList languages={LANGUAGES} active={lang} onPick={pickLanguage} />
      <section className="flex min-h-[50vh] min-w-0 shrink-0 flex-1 flex-col border-line/50 md:min-h-0 md:border-r">
        <div className="flex min-h-14 flex-wrap items-center gap-2 border-b border-line/50 px-3 py-2">
          <span className="rounded-[8px] bg-raised px-2 py-1 font-mono text-sm">{language.file}</span>
          {snippet && <span className="truncate text-sm text-muted">{snippet.title}{snippet.author && !snippet.isMine ? `, @${snippet.author}` : ""}</span>}
          {snippet && !snippet.isMine && signedIn && <ReportButton targetType="compilo_snippet" targetId={snippet.id} compact />}
          <div className="ml-auto flex items-center gap-2">
            {signedIn ? (
              <>
                <Button variant="ghost" size="sm" onClick={save} disabled={!language.ready}>
                  <FloppyDisk weight="fill" size={18} /> Saglabāt
                </Button>
                <Button variant="ghost" size="sm" onClick={share} disabled={!snippet?.isMine}>
                  {snippet?.isShared ? <Check weight="bold" size={18} /> : <ShareNetwork weight="fill" size={18} />} Dalīties
                </Button>
              </>
            ) : (
              <Link href="/ienakt" className="min-h-11 content-center px-2 text-sm text-muted underline-offset-4 hover:underline md:min-h-9">
                Ienāc, lai saglabātu
              </Link>
            )}
            {busy ? (
              <Button variant="danger" size="sm" onClick={runner.stop}>
                <Stop weight="fill" size={18} /> Apturēt
              </Button>
            ) : (
              <Button size="sm" onClick={run} disabled={!language.ready} title="Cmd vai Ctrl + Enter">
                <Play weight="fill" size={18} /> Palaist
              </Button>
            )}
          </div>
        </div>
        {status && (
          <p role="status" className="border-b border-line/50 px-3 py-2 text-sm text-muted">
            {status}
          </p>
        )}
        {language.ready ? (
          <CodeEditor value={code} onChange={updateCode} onRun={run} label={`Kods, ${language.name}`} />
        ) : (
          <div className="flex flex-1 flex-col gap-3 p-4 text-muted">
            <p>{language.name} kompilators vēl tiek pieslēgts. Pagaidām izmēģini Python, JavaScript, PHP vai HTML.</p>
            <pre className="overflow-x-auto rounded-[12px] bg-bg p-3 font-mono text-[13px]">{language.example}</pre>
          </div>
        )}
        <div className="flex items-center gap-2 border-t border-line/50 px-3 py-2 text-sm text-muted">
          <button type="button" onClick={resetExample} className="min-h-11 rounded-[12px] px-2 hover:bg-raised hover:text-text md:min-h-9">
            Atjaunot piemēru
          </button>
          {lang === "sql" && (
            <button type="button" onClick={resetSql} className="min-h-11 rounded-[12px] px-2 hover:bg-raised hover:text-text md:min-h-9">
              Atiestatīt datubāzi
            </button>
          )}
          <span className="ml-auto hidden md:inline">Cmd vai Ctrl + Enter palaiž</span>
        </div>
      </section>
      <OutputPanel
        lang={lang}
        output={runner.output}
        state={runner.state}
        progress={runner.progress}
        failed={runner.failed}
        stdin={stdin}
        onStdin={setStdin}
        onClear={runner.clear}
        preview={preview}
        clearIcon={<Trash weight="fill" size={16} />}
        schema={lang === "sql" ? schema : null}
      />
      {/* Smilškaste: tukša izcelsme, bez sīkdatnēm un bez piekļuves šai lapai. */}
      <iframe ref={frameRef} src="/compilo-runner" sandbox="allow-scripts" title="Compilo smilškaste" className="hidden" onLoad={runner.onFrameLoad} />
    </div>
  );
}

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
import { SqlHistory } from "@/components/compilo/SqlHistory";
import { useRunner, type SqlResult } from "@/components/compilo/useRunner";
import { useSqlCloud } from "@/components/compilo/useSqlCloud";
import { useSqlStatus } from "@/components/compilo/useSqlStatus";
import { deleteSqlSnapshot, loadSqlSnapshot, saveSqlSnapshot } from "@/lib/compilo/sql-store";
import { prepareSqlImport, SQL_MAX_IMPORT_BYTES, type SqlSchema } from "@/lib/compilo/runner-sql";
import { addToHistory, loadHistory, saveHistory } from "@/lib/compilo/sql-history";
import { addSlot, DEFAULT_DB_STATE, loadDbState, mergeRemoteSlots, removeSlot, saveDbState, slotKey, slotLabel, type SqlDbState, type SqlSlot } from "@/lib/compilo/sql-databases";
import { nextSqlTip } from "@/lib/compilo/sql-tips";
import { SqlDatabases } from "@/components/compilo/SqlDatabases";
import { SqlTipCard } from "@/components/compilo/SqlTipCard";
import { findLanguage, LANGUAGES, previewDocument, type LanguageId } from "@/lib/compilo/languages";
import { readHandoff } from "@/lib/compilo/handoff";
import { saveSnippet, setSnippetShared } from "@/lib/actions/compilo";
import type { Snippet } from "@/lib/data/compilo";

const DRAFT_KEY = "compilo:draft:";
const PREVIEW_DELAY_MS = 500;
const EXPORT_FILE = "vaibo-datubaze.sql";

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "application/sql" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// owner: lietotāja id vai "viesis". Pēc tā IndexedDB glabā katra konta SQL datubāzi atsevišķi.
type PendingAction = { kind: "import"; name: string } | { kind: "export" } | null;

// inClass: lietotājs ir skolēns kādā klasē. Tad tabulas un pēdējie vaicājumi aiziet klases skolotājiem (punkts 32).
type Props = { signedIn: boolean; owner: string; initial: Snippet | null; initialLanguage: LanguageId | null; inClass?: boolean };

function loadDraft(id: LanguageId): string {
  const lang = findLanguage(id)!;
  try {
    return localStorage.getItem(DRAFT_KEY + id) ?? lang.example;
  } catch {
    return lang.example;
  }
}

export function Compilo({ signedIn, owner, initial, initialLanguage, inClass = false }: Props) {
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
  const [history, setHistory] = useState<string[]>([]);
  // Vaicājums, kas tikko palaists savā datubāzē. Vēsturē tas nonāk tikai pēc izdošanās.
  const pendingQuery = useRef<string | null>(null);
  // Tukša palaišana (tabulu nolasīšana, eksports) datubāzi nemaina, tāpēc mākonī to neaugšupielādē.
  const changesDb = useRef(false);
  const importRef = useRef<HTMLInputElement>(null);
  // Eksports vai imports, līdz tas izdodas vai sākas cita palaišana. Ref vajag onSql, state vajag statusam.
  const [pending, setPendingState] = useState<PendingAction>(null);
  const pendingRef = useRef<PendingAction>(null);
  const setPending = useCallback((action: PendingAction) => {
    pendingRef.current = action;
    setPendingState(action);
  }, []);
  // Ielogotam lietotājam SQL datubāze glabājas arī mākonī, lai to var atvērt citā datorā.
  const cloud = useSqlCloud(owner, signedIn, setStatus);
  const classStatus = useSqlStatus(signedIn && inClass);
  const historyRef = useRef<string[]>([]);
  // Aktīvā SQL datubāze (līdz 3). Ref vajag onSql un runSql, state vajag joslai.
  const [dbState, setDbStateValue] = useState<SqlDbState>(DEFAULT_DB_STATE);
  const slotRef = useRef<SqlSlot>("main");
  const setDbState = useCallback(
    (next: SqlDbState) => {
      slotRef.current = next.active;
      setDbStateValue(next);
      saveDbState(owner, next);
    },
    [owner],
  );
  // Palaišanas konteksts tiek piesaistīts brīdī, kad SQL aiziet uz smilškasti: kura datubāze un vai tā ir lietotāja paša.
  // Tā pārslēgšana vai svešs koda gabals neieraksta rezultātu citas datubāzes vietā.
  const runCtx = useRef<{ slot: SqlSlot; own: boolean }>({ slot: "main", own: true });
  // Datubāzes atvēršana (mākoņa salīdzināšana un tabulu nolasīšana). Tikmēr palaist un pārslēgt nevar.
  const [preparing, setPreparingState] = useState(false);
  const preparingRef = useRef(false);
  const setPreparing = useCallback((value: boolean) => {
    preparingRef.current = value;
    setPreparingState(value);
  }, []);
  const onSql = useCallback(
    ({ schema: next, snapshot, dump }: SqlResult) => {
      setSchema(next);
      const action = pendingRef.current;
      if (dump !== null) {
        // Lejupielāde tikai pēc pogas "Eksportēt .sql".
        if (action?.kind !== "export") return;
        setPending(null);
        download(EXPORT_FILE, dump);
        setStatus(`Datubāze eksportēta failā ${EXPORT_FILE}.`);
        return;
      }
      if (action?.kind === "import") {
        setStatus(`${action.name} importēts.`);
        setPending(null);
      }
      const { slot, own } = runCtx.current;
      const key = slotKey(owner, slot);
      const query = pendingQuery.current;
      pendingQuery.current = null;
      if (query) {
        historyRef.current = addToHistory(historyRef.current, query);
        saveHistory(key, historyRef.current);
        setHistory(historyRef.current);
      }
      // Svešs SQL (kopīgota saite) darbojas pagaidu datubāzē un lietotāja datubāzi nemaina.
      if (snapshot && own) {
        saveSqlSnapshot(key, snapshot).catch(() => setStatus("Datubāzi neizdevās saglabāt šajā pārlūkā."));
        if (changesDb.current) cloud.remember(snapshot, slot);
        // Skolotājs redz tikai galveno datubāzi.
        if (next && slot === "main") classStatus.report(next, historyRef.current);
      }
    },
    [classStatus, cloud, owner, setPending],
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
    if (!language.ready || preparingRef.current) return;
    setTrusted(true);
    if (lang === "html") {
      runner.clear();
      setPreview(previewDocument(code));
      runner.setState("finished");
      return;
    }
    if (lang === "sql") {
      setPending(null);
      runSql(code, { own: !snippet || snippet.isMine, remember: true });
      return;
    }
    runner.run(lang, code, stdin);
    // runSql ir zemāk un mainās kopā ar runner un owner.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, lang, language.ready, runner, setPending, snippet, stdin]);

  // SQL: smilškaste saņem saglabāto datubāzi katru reizi, jo pēc apturēšanas darbinieks sāk no jauna.
  // own: lietotāja paša datubāze. remember: izdevies vaicājums nonāk vēsturē. dump: "Eksportēt .sql".
  async function runSql(sql: string, { own = true, remember = false, dump = false } = {}) {
    pendingQuery.current = own && remember ? sql : null;
    changesDb.current = own && sql.trim() !== "";
    const slot = slotRef.current;
    if (!own) {
      if (!foreignSql.current) runner.resetSql();
      foreignSql.current = true;
      runCtx.current = { slot, own: false };
      runner.run("sql", sql, "", null, dump);
      return;
    }
    if (foreignSql.current) runner.resetSql();
    foreignSql.current = false;
    const snapshot = await loadSqlSnapshot(slotKey(owner, slot)).catch(() => null);
    // Kamēr lasīja IndexedDB, sākās cita palaišana vai pārslēgšana: šo vairs nesūta.
    if (foreignSql.current || slotRef.current !== slot) return;
    runCtx.current = { slot, own: true };
    runner.run("sql", sql, "", snapshot, dump);
  }

  function exportSql() {
    setPending({ kind: "export" });
    setStatus("Gatavo .sql failu...");
    runSql("", { own: true, dump: true });
  }

  // Imports iet lietotāja paša datubāzē, arī ja atvērts svešs koda gabals.
  async function importSql(file: File | undefined) {
    if (importRef.current) importRef.current.value = "";
    if (!file) return;
    if (file.size > SQL_MAX_IMPORT_BYTES) return setStatus("Fails ir lielāks par 2 MB. Izvēlies mazāku .sql failu.");
    const text = await file.text().catch(() => null);
    if (text === null) return setStatus("Failu neizdevās nolasīt. Pamēģini vēlreiz.");
    setStatus(`Importē ${file.name} tavā datubāzē.`);
    setPending({ kind: "import", name: file.name });
    runSql(prepareSqlImport(text), { own: true });
  }

  // Atverot SQL, sānjosla uzreiz parāda saglabātās tabulas.
  const schemaLoaded = useRef(false);
  useEffect(() => {
    if (lang !== "sql" || schemaLoaded.current) return;
    schemaLoaded.current = true;
    void (async () => {
      // Citā datorā mākonī var būt datubāzes 2 un 3, tās parādās sarakstā.
      const state = mergeRemoteSlots(loadDbState(owner), await cloud.remoteFiles());
      setDbState(state);
      await openDb(state.active, !snippet || snippet.isMine);
    })();
    // Tikai pirmo reizi, kad atver SQL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  // Ielādē datubāzes vēsturi, salīdzina ar mākoni un parāda tabulas.
  async function openDb(slot: SqlSlot, own = true) {
    historyRef.current = loadHistory(slotKey(owner, slot));
    setHistory(historyRef.current);
    setPreparing(true);
    try {
      await cloud.prepare(slot);
      await runSql("", { own });
    } finally {
      setPreparing(false);
    }
  }

  function switchDb(next: SqlDbState) {
    if (next.active === slotRef.current && next.slots.length === dbState.slots.length) return;
    runner.resetSql();
    runner.clear();
    setSchema(null);
    setPending(null);
    setDbState(next);
    setStatus(`Atvērta „${slotLabel(next.active)}”.`);
    void openDb(next.active, !snippet || snippet.isMine);
  }

  async function resetSql() {
    if (!window.confirm("Izdzēst visas tabulas un datus šajā SQL datubāzē?")) return;
    const slot = slotRef.current;
    runner.resetSql();
    runner.clear();
    await deleteSqlSnapshot(slotKey(owner, slot)).catch(() => undefined);
    setSchema(null);
    setStatus("Datubāze atiestatīta.");
    await Promise.all([cloud.reset(slot), slot === "main" ? classStatus.clear() : Promise.resolve()]);
    runSql("");
  }

  // Papildu datubāzi izdzēš pilnībā: pārlūkā, mākonī un vēsturē. Galveno var tikai atiestatīt.
  async function removeDb(slot: SqlSlot) {
    if (slot === "main" || !window.confirm(`Izdzēst „${slotLabel(slot)}” ar visām tabulām un vaicājumu vēsturi? Atjaunot nevarēs.`)) return;
    const key = slotKey(owner, slot);
    await deleteSqlSnapshot(key).catch(() => undefined);
    saveHistory(key, []);
    await cloud.reset(slot);
    switchDb(removeSlot(dbState, slot));
    setStatus(`„${slotLabel(slot)}” izdzēsta.`);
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

  const busy = preparing || runner.state === "loading" || runner.state === "running";
  // Neizdevies imports: kļūda ir izvadē, statuss to pasaka.
  const pendingFailed = pending && runner.state === "finished" && runner.failed;
  const shownStatus = pendingFailed ? `${pending.kind === "import" ? "Imports" : "Eksports"} neizdevās. Kļūda ir izvadē.` : status;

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
              <Button size="sm" onClick={run} disabled={!language.ready || preparing} title="Cmd vai Ctrl + Enter">
                <Play weight="fill" size={18} /> Palaist
              </Button>
            )}
          </div>
        </div>
        {shownStatus && (
          <p role="status" className="border-b border-line/50 px-3 py-2 text-sm text-muted">
            {shownStatus}
          </p>
        )}
        {lang === "sql" && signedIn && inClass && (
          <p className="border-b border-line/50 px-3 py-2 text-sm text-muted" data-testid="sql-class-notice">
            Klases skolotāji redz tavas tabulas un pēdējos 10 vaicājumus datubāzē „Galvenā”.
          </p>
        )}
        {lang === "sql" && (
          <SqlDatabases state={dbState} disabled={busy} onPick={(slot) => switchDb({ ...dbState, active: slot })} onAdd={() => switchDb(addSlot(dbState))} onRemove={removeDb} />
        )}
        {language.ready ? (
          <CodeEditor value={code} onChange={updateCode} onRun={run} label={`Kods, ${language.name}`} />
        ) : (
          <div className="flex flex-1 flex-col gap-3 p-4 text-muted">
            <p>{language.name} kompilators vēl tiek pieslēgts. Pagaidām izmēģini Python, JavaScript, PHP vai HTML.</p>
            <pre className="overflow-x-auto rounded-[12px] bg-bg p-3 font-mono text-[13px]">{language.example}</pre>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2 border-t border-line/50 px-3 py-2 text-sm text-muted">
          <button type="button" onClick={resetExample} className="min-h-11 rounded-[12px] px-2 hover:bg-raised hover:text-text md:min-h-9">
            Atjaunot piemēru
          </button>
          {lang === "sql" && (
            <>
              <button type="button" onClick={resetSql} disabled={busy} className="min-h-11 rounded-[12px] px-2 hover:bg-raised hover:text-text disabled:opacity-50 md:min-h-9">
                Atiestatīt datubāzi
              </button>
              <button type="button" onClick={exportSql} disabled={busy} className="min-h-11 rounded-[12px] px-2 hover:bg-raised hover:text-text disabled:opacity-50 md:min-h-9">
                Eksportēt .sql
              </button>
              <button type="button" onClick={() => importRef.current?.click()} disabled={busy} className="min-h-11 rounded-[12px] px-2 hover:bg-raised hover:text-text disabled:opacity-50 md:min-h-9">
                Importēt .sql
              </button>
              <input ref={importRef} type="file" accept=".sql,text/plain" className="hidden" aria-label="Importēt .sql failu" onChange={(e) => importSql(e.target.files?.[0])} />
            </>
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
        sqlTools={
          <>
            <SqlTipCard tip={nextSqlTip(schema)} onUse={updateCode} />
            <SqlHistory items={history} onPick={updateCode} />
          </>
        }
      />
      {/* Smilškaste: tukša izcelsme, bez sīkdatnēm un bez piekļuves šai lapai. */}
      <iframe ref={frameRef} src="/compilo-runner" sandbox="allow-scripts" title="Compilo smilškaste" className="hidden" onLoad={runner.onFrameLoad} />
    </div>
  );
}

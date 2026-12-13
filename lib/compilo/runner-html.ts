// Vaibo Compilo smilškaste (BACKLOG 31). Lapa /compilo-runner dzīvo iframe ar sandbox="allow-scripts"
// bez allow-same-origin, tātad tai ir tukša izcelsme: nav sīkdatņu, nav localStorage, nav piekļuves vecāka DOM.
// Kods izpildās Web Worker iekšā, ko var apturēt ar terminate(). CSP aizliedz tīklu, izņemot /compilo-vendor/
// un vienas @yowasp/clang versijas mapi jsDelivr (C un C++ kompilators).
import { RUN_TIMEOUT_MS } from "@/lib/compilo/languages";
import { CLANG_BASE, CLANG_WORKER } from "@/lib/compilo/runner-clang";
import { SQL_WORKER } from "@/lib/compilo/runner-sql";

const JS_WORKER = String.raw`
let input = [];
const fmt = (v) => {
  if (typeof v === "string") return v;
  if (v instanceof Error) return v.name + ": " + v.message;
  if (typeof v === "function") return "[funkcija " + (v.name || "bez nosaukuma") + "]";
  try { return JSON.stringify(v, null, 0) ?? String(v); } catch { return String(v); }
};
const out = (stream) => (...args) => postMessage({ type: "out", stream, text: args.map(fmt).join(" ") + "\n" });
console.log = console.info = console.debug = out("stdout");
console.error = console.warn = out("stderr");
self.prompt = self.readline = () => (input.length ? input.shift() : null);
const lineOf = (err) => {
  const m = String(err && err.stack || "").match(/blob:[^\s)]*:(\d+):\d+/);
  return m ? Number(m[1]) : null;
};
const report = (err, line) => {
  const where = line ? "Kļūda " + line + ". rindā: " : "Kļūda: ";
  postMessage({ type: "out", stream: "stderr", text: where + (err && err.name ? err.name + ": " + err.message : String(err)) + "\n" });
};
self.addEventListener("error", (e) => { e.preventDefault(); report(e.error || e.message, e.lineno || lineOf(e.error)); });
self.addEventListener("unhandledrejection", (e) => { e.preventDefault(); report(e.reason, lineOf(e.reason)); });
self.onmessage = (e) => {
  input = e.data.stdin ? String(e.data.stdin).split("\n") : [];
  postMessage({ type: "started" });
  const url = URL.createObjectURL(new Blob([e.data.code], { type: "text/javascript" }));
  try { importScripts(url); postMessage({ type: "done", ok: true }); }
  catch (err) { report(err, lineOf(err)); postMessage({ type: "done", ok: false }); }
};
`;

const PY_WORKER = String.raw`
let py = null;
const clean = (msg) => {
  const lines = String(msg).split("\n");
  const start = lines.findIndex((l) => l.includes('File "main.py"'));
  return start === -1 ? msg : ["Traceback (most recent call last):", ...lines.slice(start)].join("\n");
};
self.onmessage = async (e) => {
  try {
    if (!py) {
      postMessage({ type: "loading", what: "Python" });
      const { loadPyodide } = await import("__VENDOR__pyodide/pyodide.mjs");
      py = await loadPyodide({ indexURL: "__VENDOR__pyodide/" });
    }
    const lines = e.data.stdin ? String(e.data.stdin).split("\n") : [];
    let i = 0;
    py.setStdin({ stdin: () => (i < lines.length ? lines[i++] : undefined) });
    py.setStdout({ batched: (t) => postMessage({ type: "out", stream: "stdout", text: t + "\n" }) });
    py.setStderr({ batched: (t) => postMessage({ type: "out", stream: "stderr", text: t + "\n" }) });
    postMessage({ type: "started" });
    const scope = py.globals.get("dict")();
    try { await py.runPythonAsync(e.data.code, { globals: scope, filename: "main.py" }); }
    finally { scope.destroy(); }
    postMessage({ type: "done", ok: true });
  } catch (err) {
    postMessage({ type: "out", stream: "stderr", text: clean(err && err.message || err) + "\n" });
    postMessage({ type: "done", ok: false });
  }
};
`;

const PHP_WORKER = String.raw`
// PHP pārlūka būve sāknē atsaucas uz document un window. Darbiniekā tos aizstāj tukši objekti bez DOM.
self.window = self;
self.document = { getElementById: () => null, querySelector: () => null, addEventListener() {}, removeEventListener() {}, body: null };
let PhpWeb = null;
self.onmessage = async (e) => {
  try {
    if (!PhpWeb) {
      postMessage({ type: "loading", what: "PHP" });
      ({ PhpWeb } = await import("__VENDOR__php/PhpWeb.mjs"));
    }
    const php = new PhpWeb({ autoTransaction: false });
    const named = (ev) => ev.detail.join("").replaceAll("php-wasm run script", "index.php");
    php.addEventListener("output", (ev) => postMessage({ type: "out", stream: "stdout", text: named(ev) }));
    php.addEventListener("error", (ev) => postMessage({ type: "out", stream: "stderr", text: named(ev) }));
    await php.binary;
    if (e.data.stdin) php.inputString(String(e.data.stdin));
    postMessage({ type: "started" });
    // Iegultajā PHP nav konstantes STDIN. To pieliek pirmajā rindā, lai kļūdu rindu numuri nemainās.
    const stdinLine = 'if (!defined("STDIN")) define("STDIN", fopen("php://stdin", "r"));';
    const src = String(e.data.code);
    const code = /^<\?php\b/i.test(src) ? src.replace(/^<\?php\b/i, "<?php " + stdinLine) : "<?php " + stdinLine + " ?>" + src;
    const exit = await php.run(code);
    postMessage({ type: "done", ok: exit === 0 });
  } catch (err) {
    postMessage({ type: "out", stream: "stderr", text: "Kļūda: " + (err && err.message || err) + "\n" });
    postMessage({ type: "done", ok: false });
  }
};
`;

// Vecāka lapa sūta {type:"run", id, lang, code, stdin} un {type:"stop", id}. Atbildes nāk ar to pašu id.
const RUNNER_SCRIPT = String.raw`
const TIMEOUT = __TIMEOUT__;
const VENDOR_BASE = __VENDOR_BASE__;
const SOURCES = { javascript: __JS__, python: __PY__, php: __PHP__, c: __CLANG__, cpp: __CLANG__, sql: __SQL__ };
// Klasiski darbinieki: modulis no blob: tukšā izcelsmē Chrome neielādējas. Pyodide un PHP nāk ar import().
const MODULE = {};
const pool = {};
let current = null;
const send = (msg) => parent.postMessage(msg, "*");
function spawn(lang) {
  const src = SOURCES[lang].replaceAll("__VENDOR__", VENDOR_BASE);
  const url = URL.createObjectURL(new Blob([src], { type: "text/javascript" }));
  return new Worker(url, MODULE[lang] ? { type: "module" } : undefined);
}
function finish(reason) {
  if (!current) return;
  clearTimeout(current.timer);
  const { id, key, worker } = current;
  current = null;
  if (reason !== "done") { worker.terminate(); delete pool[key]; }
  if (reason !== "quiet") send({ type: reason === "done" ? "done" : reason, id });
}
function run(msg) {
  if (current) finish(current.finished ? "quiet" : "stopped");
  const lang = msg.lang;
  if (!SOURCES[lang]) return send({ type: "out", id: msg.id, stream: "stderr", text: "Šī valoda vēl nestrādā.\n" });
  // JavaScript katru reizi dabū jaunu darbinieku, lai iepriekšējie taimeri neturpinātos.
  if (lang === "javascript" && pool[lang]) { pool[lang].terminate(); delete pool[lang]; }
  // C un C++ dala vienu darbinieku un vienu ielādētu kompilatoru.
  const key = lang === "cpp" ? "c" : lang;
  const worker = pool[key] || (pool[key] = spawn(lang));
  current = { id: msg.id, key, worker, timer: 0, finished: false };
  const startClock = () => { clearTimeout(current.timer); current.timer = setTimeout(() => finish(current.finished ? "quiet" : "timeout"), TIMEOUT); };
  worker.onmessage = (e) => {
    if (!current || current.worker !== worker) return;
    const data = e.data || {};
    if (data.type === "started") { startClock(); send({ type: "started", id: msg.id }); }
    else if (data.type === "loading") send({ type: "loading", id: msg.id, what: data.what });
    else if (data.type === "progress") send({ type: "progress", id: msg.id, done: Number(data.done) || 0, total: Number(data.total) || 0 });
    else if (data.type === "out") send({ type: "out", id: msg.id, stream: data.stream, text: String(data.text) });
    // SQL: rezultātu tabula un shēma ar datubāzes momentuzņēmumu (Blob), ko vecāks glabā IndexedDB.
    // Tikai SQL darbinieks: JavaScript un Python kods arī var izsaukt postMessage.
    else if (data.type === "table" && key === "sql") send({ type: "table", id: msg.id, table: data.table });
    else if (data.type === "sql" && key === "sql") send({ type: "sql", id: msg.id, schema: data.schema, snapshot: data.snapshot instanceof Blob ? data.snapshot : null, dump: typeof data.dump === "string" ? data.dump : null });
    else if (data.type === "done") {
      send({ type: "exit", id: msg.id, ok: !!data.ok });
      // JavaScript taimeri vēl var rakstīt, tāpēc darbinieks paliek līdz laika beigām vai nākamajai palaišanai.
      if (lang === "javascript") current.finished = true; else finish("done");
    }
  };
  worker.onerror = (e) => {
    e.preventDefault();
    send({ type: "out", id: msg.id, stream: "stderr", text: "Kļūda: " + (e.message || "nezināma") + "\n" });
    send({ type: "exit", id: msg.id, ok: false });
    finish("quiet");
  };
  const snapshot = lang === "sql" && msg.snapshot instanceof Blob ? msg.snapshot : null;
  worker.postMessage({ lang, code: String(msg.code), stdin: String(msg.stdin || ""), snapshot, dump: lang === "sql" && msg.dump === true });
}
window.addEventListener("message", (e) => {
  if (e.source !== parent) return;
  const msg = e.data || {};
  if (msg.type === "run") run(msg);
  else if (msg.type === "ping") send({ type: "ready" });
  // "Atiestatīt" SQL: datubāze atmiņā pazūd kopā ar darbinieku.
  else if (msg.type === "reset-sql") { if (current && current.key === "sql") finish("quiet"); if (pool.sql) { pool.sql.terminate(); delete pool.sql; } }
  else if (msg.type === "stop" && current) finish(current.finished ? "quiet" : "stopped");
});
send({ type: "ready" });
`;

export function runnerScript(vendorBase: string): string {
  return RUNNER_SCRIPT.replace("__TIMEOUT__", String(RUN_TIMEOUT_MS))
    .replace("__JS__", JSON.stringify(JS_WORKER))
    .replace("__PY__", JSON.stringify(PY_WORKER))
    .replace("__PHP__", JSON.stringify(PHP_WORKER))
    .replaceAll("__CLANG__", () => JSON.stringify(CLANG_WORKER))
    .replace("__SQL__", () => JSON.stringify(SQL_WORKER))
    .replace("__VENDOR_BASE__", JSON.stringify(vendorBase));
}

export function runnerHtml(vendorBase: string): string {
  return `<!doctype html><html lang="lv"><head><meta charset="utf-8"><title>Compilo smilškaste</title></head><body><script>${runnerScript(vendorBase)}</script></body></html>`;
}

// Tīkls aizliegts: connect-src un script-src atļauj tikai Pyodide un PHP failus no šīs pašas vietnes
// un vienas Clang versijas mapi jsDelivr. C programma pati tīklu neredz, tai ir tikai WASI izvade un ievade.
export function runnerCsp(vendorBase: string): string {
  return [
    "default-src 'none'",
    // Arī tieši atvērta lapa paliek tukšā izcelsmē, ne tikai iframe ar sandbox atribūtu.
    "sandbox allow-scripts",
    `script-src 'unsafe-inline' 'unsafe-eval' 'wasm-unsafe-eval' blob: ${vendorBase} ${CLANG_BASE}`,
    "worker-src blob:",
    `connect-src ${vendorBase} ${CLANG_BASE}`,
    "frame-ancestors 'self'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join("; ");
}

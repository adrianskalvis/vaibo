// Vaibo Compilo SQL (BACKLOG 32). PostgreSQL 17 kā WebAssembly (PGlite, Apache-2.0) smilškastes darbiniekā.
// Smilškastei nav savas krātuves (tukša izcelsme), tāpēc datubāze dzīvo atmiņā. Pēc katras izdevušās palaišanas
// darbinieks sūta saspiestu datu mapi (dumpDataDir) vecākam, tas to glabā IndexedDB un nākamreiz atsūta atpakaļ.

export const SQL_MAX_ROWS = 500;
export const SQL_MAX_COLUMNS = 100;
export const SQL_MAX_CELL = 1000;
// Saspiesta datu mape ir ap 4,4 MB. Lielāku momentuzņēmumu vecāks nesaglabā.
export const SQL_MAX_SNAPSHOT_BYTES = 50_000_000;
// Eksportētais .sql (pg_dump teksts) un importējamais fails.
export const SQL_MAX_DUMP_CHARS = 5_000_000;
export const SQL_MAX_IMPORT_BYTES = 2_000_000;

// Tabulas ar kolonnām, tipiem un atslēgām sānjoslai "Tabulas". Tikai shēma public.
export const SQL_SCHEMA_QUERY = `
select c.table_name as t, c.column_name as c, c.data_type as ty,
  exists (
    select 1 from information_schema.table_constraints tc
    join information_schema.key_column_usage k on k.constraint_name = tc.constraint_name and k.table_schema = tc.table_schema
    where tc.constraint_type = 'PRIMARY KEY' and tc.table_schema = 'public' and k.table_name = c.table_name and k.column_name = c.column_name
  ) as pk,
  (
    select u.table_name from information_schema.table_constraints tc
    join information_schema.key_column_usage k on k.constraint_name = tc.constraint_name and k.table_schema = tc.table_schema
    join information_schema.constraint_column_usage u on u.constraint_name = tc.constraint_name and u.constraint_schema = tc.table_schema
    where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public' and k.table_name = c.table_name and k.column_name = c.column_name
    limit 1
  ) as fk
from information_schema.columns c
where c.table_schema = 'public'
order by c.table_name, c.ordinal_position`;

export const SQL_FUNCTIONS_QUERY = `
select p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')' as f
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' order by 1`;

export type SqlColumn = { name: string; type: string; pk: boolean; fk: string | null };
export type SqlSchema = { tables: { name: string; columns: SqlColumn[] }[]; functions: string[] };
export type SqlTable = { columns: string[]; rows: string[][]; total: number; ms: number };

// Imports: psql komandas (\restrict, \connect) PGlite nesaprot, tāpēc tās izmet. pg_dump iestata tukšu
// search_path, tāpēc beigās "reset all", lai nākamie vaicājumi atrod tabulas bez "public.".
export function prepareSqlImport(text: string): string {
  const body = text
    .split(/\r?\n/)
    .filter((line) => !line.startsWith("\\"))
    .join("\n");
  return `${body}\nreset all;\n`;
}

// Darbinieka kods ir teksts (smilškastē nav moduļu), tāpēc palīgfunkcijas ir rakstītas tieši JS virknē zemāk.
export const SQL_WORKER = String.raw`
let db = null;
const SCHEMA = __SCHEMA__;
const FUNCS = __FUNCS__;
const MAX_ROWS = __MAX_ROWS__;
const MAX_COLUMNS = __MAX_COLUMNS__;
const MAX_CELL = __MAX_CELL__;
const MAX_DUMP = __MAX_DUMP__;
const cut = (t) => (t.length > MAX_CELL ? t.slice(0, MAX_CELL) + "…" : t);
const cell = (v) => {
  if (v === null || v === undefined) return "NULL";
  if (v instanceof Date) return v.toISOString();
  if (typeof v === "object") {
    try { return JSON.stringify(v, (_k, x) => (typeof x === "bigint" ? x.toString() : x)); } catch { return String(v); }
  }
  return String(v);
};
async function open(snapshot) {
  const { PGlite } = await import("__VENDOR__pglite/index.js");
  db = await PGlite.create(snapshot ? { loadDataDir: snapshot } : {});
}
async function schema() {
  const cols = await db.query(SCHEMA);
  const funcs = await db.query(FUNCS);
  const tables = [];
  for (const r of cols.rows) {
    const column = { name: r.c, type: r.ty, pk: !!r.pk, fk: r.fk || null };
    const last = tables[tables.length - 1];
    if (last && last.name === r.t) last.columns.push(column); else tables.push({ name: r.t, columns: [column] });
  }
  return { tables, functions: funcs.rows.map((r) => r.f) };
}
self.onmessage = async (e) => {
  try {
    if (!db) {
      postMessage({ type: "loading", what: "PostgreSQL" });
      try { await open(e.data.snapshot || null); }
      catch (err) {
        // Bojāts momentuzņēmums: sāk ar tukšu datubāzi, lai lietotājs nepaliek bez SQL.
        if (!e.data.snapshot) throw err;
        postMessage({ type: "out", stream: "stderr", text: "Saglabāto datubāzi neizdevās atvērt. Sākta jauna.\n" });
        await open(null);
      }
    }
    postMessage({ type: "started" });
    // "Eksportēt .sql": pg_dump (pglite-tools, Apache-2.0) bez īpašniekiem un tiesībām, dati kā INSERT.
    if (e.data.dump) {
      const { pgDump } = await import("__VENDOR__pglite-tools/pg_dump.js");
      const file = await pgDump({ pg: db, args: ["--no-owner", "--no-privileges", "--inserts"] });
      const text = await file.text();
      if (text.length > MAX_DUMP) throw new Error("Datubāze ir lielāka par 5 MB, to nevar eksportēt. Izdzēs liekās tabulas vai rindas.");
      postMessage({ type: "sql", schema: await schema(), snapshot: null, dump: text });
      return postMessage({ type: "done", ok: true });
    }
    const code = String(e.data.code);
    if (!code.trim()) {
      postMessage({ type: "sql", schema: await schema(), snapshot: null });
      return postMessage({ type: "done", ok: true });
    }
    const t0 = performance.now();
    const results = await db.exec(code);
    const ms = Math.round(performance.now() - t0);
    // PGlite affectedRows vairākiem vaicājumiem summējas, tāpēc skarto rindu skaitu nerāda.
    let tables = 0;
    for (const r of results) {
      if (r.fields.length) {
        tables += 1;
        const columns = r.fields.slice(0, MAX_COLUMNS).map((f) => f.name);
        const rows = r.rows.slice(0, MAX_ROWS).map((row) => columns.map((c) => cut(cell(row[c]))));
        postMessage({ type: "table", table: { columns, rows, total: r.rows.length, ms } });
      }
    }
    if (!tables) postMessage({ type: "out", stream: "info", text: "Izpildīts " + ms + " ms.\n" });
    postMessage({ type: "sql", schema: await schema(), snapshot: await db.dumpDataDir("gzip") });
    postMessage({ type: "done", ok: true });
  } catch (err) {
    const parts = ["Kļūda: " + ((err && err.message) || err)];
    if (err && err.detail) parts.push("Sīkāk: " + err.detail);
    if (err && err.hint) parts.push("Ieteikums: " + err.hint);
    postMessage({ type: "out", stream: "stderr", text: parts.join("\n") + "\n" });
    postMessage({ type: "done", ok: false });
  }
};
`
  .replace("__SCHEMA__", JSON.stringify(SQL_SCHEMA_QUERY))
  .replace("__FUNCS__", JSON.stringify(SQL_FUNCTIONS_QUERY))
  .replace("__MAX_ROWS__", String(SQL_MAX_ROWS))
  .replace("__MAX_COLUMNS__", String(SQL_MAX_COLUMNS))
  .replace("__MAX_CELL__", String(SQL_MAX_CELL))
  .replace("__MAX_DUMP__", String(SQL_MAX_DUMP_CHARS));

const isStrings = (v: unknown, max: number): v is string[] => Array.isArray(v) && v.length <= max && v.every((x) => typeof x === "string");

// Vecāks pārbauda smilškastes ziņu formu, pirms to rāda React.
export function parseSqlTable(value: unknown): SqlTable | null {
  const t = value as Partial<SqlTable> | null;
  if (!t || !isStrings(t.columns, SQL_MAX_COLUMNS) || !Array.isArray(t.rows) || t.rows.length > SQL_MAX_ROWS) return null;
  if (!t.rows.every((r) => isStrings(r, SQL_MAX_COLUMNS) && r.every((c) => c.length <= SQL_MAX_CELL + 1))) return null;
  if (typeof t.total !== "number" || typeof t.ms !== "number") return null;
  return { columns: t.columns, rows: t.rows as string[][], total: t.total, ms: t.ms };
}

export function parseSqlSchema(value: unknown): SqlSchema | null {
  const s = value as Partial<SqlSchema> | null;
  if (!s || !Array.isArray(s.tables) || !isStrings(s.functions, 1000)) return null;
  const ok = s.tables.every(
    (t) =>
      t && typeof t.name === "string" && Array.isArray(t.columns) &&
      t.columns.every((c) => c && typeof c.name === "string" && typeof c.type === "string" && typeof c.pk === "boolean" && (c.fk === null || typeof c.fk === "string")),
  );
  return ok ? { tables: s.tables, functions: s.functions } : null;
}

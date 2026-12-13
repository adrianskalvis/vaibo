import { test } from "node:test";
import assert from "node:assert/strict";
import {
  checkResultSchema,
  composeSql,
  errorText,
  lastTable,
  parseCheckResponse,
  parseCheckResult,
  parseSqlSetup,
  reasonText,
  runOutcome,
  toCheckResult,
} from "./sql-task";

const table = (columns: string[], rows: string[][], total = rows.length) => ({ columns, rows, total, ms: 1 });

test("composeSql pieliek semikolu aiz sākuma SQL un atstāj vaicājumu nemainītu", () => {
  assert.equal(composeSql("create table a(id int)", "select 1"), "create table a(id int);\nselect 1");
  assert.equal(composeSql("create table a(id int);\n\n", "select 1"), "create table a(id int);\nselect 1");
  assert.equal(composeSql("   ", "select 1"), "select 1");
});

test("lastTable ņem pēdējo tabulu, citas rindas izlaiž", () => {
  const first = table(["a"], [["1"]]);
  const second = table(["b"], [["2"]]);
  const output = [
    { stream: "table" as const, text: "" as const, table: first },
    { stream: "table" as const, text: "" as const, table: second },
    { stream: "info" as const, text: "Izpildīts 2 ms.\n" },
  ];
  assert.equal(lastTable(output), second);
  assert.equal(lastTable([{ stream: "stdout", text: "x" }]), null);
  assert.equal(lastTable([]), null);
});

test("runOutcome kļūdas gadījumā atdod PostgreSQL tekstu", () => {
  const output = [
    { stream: "stderr" as const, text: "Kļūda: relation \"x\" does not exist\n" },
    { stream: "stderr" as const, text: "Ieteikums: pārbaudi nosaukumu\n" },
  ];
  assert.deepEqual(runOutcome(output, true), { ok: false, error: "Kļūda: relation \"x\" does not exist\nIeteikums: pārbaudi nosaukumu" });
  assert.deepEqual(runOutcome([], true), { ok: false, error: "Vaicājums neizdevās." });
  assert.equal(errorText([{ stream: "stdout", text: "ok" }]), "");
  const t = table(["a"], [["1"]]);
  assert.deepEqual(runOutcome([{ stream: "table", text: "", table: t }], false), { ok: true, table: t });
});

test("toCheckResult atdod kolonnas un rindas bez total un ms", () => {
  assert.deepEqual(toCheckResult(table(["vards"], [["Anna"], ["Bruno"]])), {
    ok: true,
    result: { columns: ["vards"], rows: [["Anna"], ["Bruno"]] },
  });
});

test("toCheckResult atsaka bez tabulas un ar apgrieztu rezultātu", () => {
  assert.equal(toCheckResult(null).ok, false);
  assert.equal(toCheckResult(table([], [])).ok, false);
  const cut = toCheckResult(table(["id"], [["1"]], 501));
  assert.deepEqual(cut, { ok: false, error: "Rindu ir par daudz (501), pārbaudei der līdz 500. Sašaurini ar WHERE vai LIMIT." });
});

test("toCheckResult atsaka rezultātu, kas nepietilpst servera darbībā", () => {
  const big = "x".repeat(1000);
  const rows = Array.from({ length: 500 }, () => Array.from({ length: 2 }, () => big));
  assert.deepEqual(toCheckResult(table(["a", "b"], rows)), { ok: false, error: "Rezultāts ir par lielu pārbaudei. Atlasi mazāk kolonnu vai rindu." });
});

test("reasonText dod latviskus tekstus", () => {
  assert.equal(reasonText("columns"), "Kolonnas nesakrīt. Pārbaudi, ko atlasi aiz SELECT.");
  assert.equal(reasonText("row_count"), "Rindu skaits nesakrīt. Pārbaudi WHERE.");
  assert.equal(reasonText("rows"), "Rindu skaits sakrīt, saturs nē. Pārbaudi WHERE.");
  assert.equal(reasonText(null), "Rezultāts nesakrīt. Izlabo vaicājumu un pārbaudi vēlreiz.");
});

test("parseCheckResponse nezināmu formu uzskata par neizturētu", () => {
  assert.deepEqual(parseCheckResponse({ passed: true, reason: null, status: "submitted" }), { passed: true, reason: null, status: "submitted" });
  assert.deepEqual(parseCheckResponse({ passed: false, reason: "rows", status: null }), { passed: false, reason: "rows", status: null });
  assert.deepEqual(parseCheckResponse({ passed: "true", reason: "drop table", status: 1 }), { passed: false, reason: null, status: null });
  assert.deepEqual(parseCheckResponse(null), { passed: false, reason: null, status: null });
  assert.deepEqual(parseCheckResponse("passed"), { passed: false, reason: null, status: null });
});

test("checkResultSchema prasa vienādu kolonnu skaitu katrā rindā un ievēro robežas", () => {
  assert.equal(checkResultSchema.safeParse({ columns: ["a", "b"], rows: [["1", "2"]] }).success, true);
  assert.equal(checkResultSchema.safeParse({ columns: ["a", "b"], rows: [["1"]] }).success, false);
  assert.equal(checkResultSchema.safeParse({ columns: [], rows: [] }).success, false);
  assert.equal(checkResultSchema.safeParse({ columns: ["a"], rows: Array.from({ length: 501 }, () => ["1"]) }).success, false);
  assert.equal(checkResultSchema.safeParse({ columns: ["a"], rows: [[1]] }).success, false);
  assert.deepEqual(parseCheckResult({ columns: ["a"], rows: [] }), { columns: ["a"], rows: [] });
  assert.equal(parseCheckResult({ columns: "a" }), null);
});

test("parseSqlSetup lasa pirmo rindu, tukšs saraksts nozīmē, ka pārbaudes nav", () => {
  assert.deepEqual(parseSqlSetup([{ setup_sql: "create table a(id int);", ordered: true }]), { setup: "create table a(id int);", ordered: true });
  assert.deepEqual(parseSqlSetup({ setup_sql: "", ordered: null }), { setup: "", ordered: false });
  assert.equal(parseSqlSetup([]), null);
  assert.equal(parseSqlSetup(null), null);
  assert.equal(parseSqlSetup([{ setup_sql: 5 }]), null);
});

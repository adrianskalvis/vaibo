import { test } from "node:test";
import assert from "node:assert/strict";
import { findLanguage, languageFromFence, previewDocument, PREVIEW_CSP, LANGUAGES } from "./languages";
import { parseHandoff } from "./handoff";
import { runnerCsp, runnerHtml } from "./runner-html";
import { CLANG_BASE } from "./runner-clang";
import { parseSqlSchema, parseSqlTable } from "./runner-sql";

test("koda bloka valoda kļūst par Compilo valodu", () => {
  assert.equal(languageFromFence("py"), "python");
  assert.equal(languageFromFence(" JS "), "javascript");
  assert.equal(languageFromFence("c++"), "cpp");
  assert.equal(languageFromFence("postgresql"), "sql");
  assert.equal(languageFromFence("rust"), null);
  assert.equal(languageFromFence(null), null);
});

test("katrai valodai ir sākuma piemērs, visas 7 ir gatavas", () => {
  assert.equal(LANGUAGES.length, 7);
  for (const l of LANGUAGES) assert.ok(l.example.length > 20, l.id);
  assert.ok(LANGUAGES.every((l) => l.ready));
  assert.equal(findLanguage("python")?.ready, true);
  assert.equal(findLanguage("java"), null);
});

test("nodošana no čata pieņem tikai zināmu valodu un saprātīgu garumu", () => {
  assert.deepEqual(parseHandoff(JSON.stringify({ language: "python", code: "print(1)" })), { language: "python", code: "print(1)" });
  assert.equal(parseHandoff(JSON.stringify({ language: "ruby", code: "x" })), null);
  assert.equal(parseHandoff(JSON.stringify({ language: "python", code: "x".repeat(100_001) })), null);
  assert.equal(parseHandoff("{nav json"), null);
  assert.equal(parseHandoff(null), null);
});

test("HTML priekšskatījums sākas ar CSP bez tīkla", () => {
  const doc = previewDocument("<p>sveiki</p>");
  assert.ok(doc.startsWith(`<!doctype html><meta http-equiv="Content-Security-Policy" content="${PREVIEW_CSP}">`));
  assert.match(PREVIEW_CSP, /default-src 'none'/);
  assert.doesNotMatch(PREVIEW_CSP, /connect-src/);
  assert.ok(!doc.split("<p>sveiki</p>")[0].includes("\n"), "priekšā nav jaunu rindu, rindu numuri sakrīt");
});

test("smilškastes CSP atļauj tīklu tikai uz /compilo-vendor/", () => {
  const base = "https://vaibo.lv/compilo-vendor/";
  const csp = runnerCsp(base);
  assert.match(csp, /default-src 'none'/);
  assert.match(csp, new RegExp(`connect-src ${base.replaceAll("/", "\\/")} ${CLANG_BASE.replaceAll("/", "\\/").replaceAll(".", "\\.")}(;|$)`));
  assert.match(csp, /frame-ancestors 'self'/);
  const html = runnerHtml(base);
  assert.ok(html.includes(JSON.stringify(base)));
  assert.ok(!html.includes("__VENDOR_BASE__") && !html.includes("__TIMEOUT__"));
});

test("C un C++: CSP atļauj tikai vienas Clang versijas mapi, darbinieks ir abām valodām", () => {
  const csp = runnerCsp("https://vaibo.lv/compilo-vendor/");
  const connect = csp.split("; ").find((d) => d.startsWith("connect-src")) ?? "";
  assert.equal(connect, `connect-src https://vaibo.lv/compilo-vendor/ ${CLANG_BASE}`);
  assert.match(CLANG_BASE, /^https:\/\/cdn\.jsdelivr\.net\/npm\/@yowasp\/clang@\d+\.[^/]+\/gen\/$/);
  const html = runnerHtml("https://vaibo.lv/compilo-vendor/");
  assert.ok(!html.includes("__CLANG__") && !html.includes("__SIZE__"));
  assert.ok(html.includes("c: \"") && html.includes("cpp: \""));
});

// __VENDOR__ smilškaste aizstāj ar /compilo-vendor/ adresi, palaižot darbinieku (runnerScript, spawn).
test("SQL darbinieks ielādē PGlite tikai no /compilo-vendor/", () => {
  const html = runnerHtml("https://vaibo.test/compilo-vendor/");
  assert.ok(html.includes("__VENDOR__pglite/index.js"));
  assert.ok(!html.includes("__SQL__"));
});

test("SQL: vecāks pieņem tikai pareizas formas tabulu un shēmu", () => {
  assert.deepEqual(parseSqlTable({ columns: ["a"], rows: [["1"]], total: 1, ms: 2 }), { columns: ["a"], rows: [["1"]], total: 1, ms: 2 });
  assert.equal(parseSqlTable({ columns: [{}], rows: [], total: 0, ms: 0 }), null);
  assert.equal(parseSqlTable({ columns: ["a"], rows: [[{ $$typeof: 1 }]], total: 1, ms: 0 }), null);
  assert.equal(parseSqlSchema({ tables: [{ name: "t", columns: [{ name: "id", type: "integer", pk: true, fk: null }] }], functions: [] })?.tables.length, 1);
  assert.equal(parseSqlSchema({ tables: "x", functions: [] }), null);
});

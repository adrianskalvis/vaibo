import { test } from "node:test";
import assert from "node:assert/strict";
import { addToHistory, SQL_HISTORY_MAX, SQL_HISTORY_MAX_CHARS } from "./sql-history";
import { prepareSqlImport } from "./runner-sql";

test("vēsture: jaunākais pirmais, bez dublikātiem", () => {
  const list = addToHistory(addToHistory(addToHistory([], "select 1;"), "select 2;"), " select 1; ");
  assert.deepEqual(list, ["select 1;", "select 2;"]);
});

test("vēsture: ne vairāk par 20, tukšu un garu neliek", () => {
  let list: string[] = [];
  for (let i = 0; i < SQL_HISTORY_MAX + 5; i += 1) list = addToHistory(list, `select ${i};`);
  assert.equal(list.length, SQL_HISTORY_MAX);
  assert.equal(list[0], `select ${SQL_HISTORY_MAX + 4};`);
  assert.deepEqual(addToHistory(list, "   "), list);
  assert.deepEqual(addToHistory(list, "x".repeat(SQL_HISTORY_MAX_CHARS + 1)), list);
});

test("vēsture: sākotnējais saraksts netiek mainīts", () => {
  const original = ["select 1;"];
  addToHistory(original, "select 2;");
  assert.deepEqual(original, ["select 1;"]);
});

test("imports: psql komandas izmet, beigās reset all", () => {
  const sql = prepareSqlImport("\\restrict abc\r\nSELECT pg_catalog.set_config('search_path', '', false);\ncreate table a (id int);\n\\unrestrict abc");
  assert.ok(!sql.includes("\\restrict"));
  assert.ok(!sql.includes("\\unrestrict"));
  assert.ok(sql.includes("create table a (id int);"));
  assert.ok(sql.trimEnd().endsWith("reset all;"));
});

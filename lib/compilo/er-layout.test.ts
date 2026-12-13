import { test } from "node:test";
import assert from "node:assert/strict";
import { erLayout, clip, ER_MAX_TABLES, ER_BOX_W, ER_HEAD_H, ER_ROW_H } from "./er-layout";
import type { SqlSchema } from "./runner-sql";

const col = (name: string, pk = false, fk: string | null = null) => ({ name, type: "integer", pk, fk });
const schema = (tables: SqlSchema["tables"]): SqlSchema => ({ tables, functions: [] });

test("ER izkārtojums liek tabulas 2 stabiņos un rindas augstums ir augstākās tabulas augstums", () => {
  const l = erLayout(schema([
    { name: "klases", columns: [col("id", true)] },
    { name: "skoleni", columns: [col("id", true), col("klase_id", false, "klases"), col("vards")] },
    { name: "atzimes", columns: [col("id", true)] },
  ]));
  assert.equal(l.boxes.length, 3);
  assert.equal(l.boxes[0].y, l.boxes[1].y);
  assert.ok(l.boxes[1].x > l.boxes[0].x + ER_BOX_W);
  assert.equal(l.boxes[2].x, l.boxes[0].x);
  assert.ok(l.boxes[2].y >= l.boxes[1].y + ER_HEAD_H + 3 * ER_ROW_H);
  assert.ok(l.height >= l.boxes[2].y + l.boxes[2].h);
  assert.equal(l.boxes[1].columns[1].key, "FK");
  assert.equal(l.boxes[0].columns[0].key, "PK");
});

test("FK saite iet no kolonnas rindas uz mērķa galveni, nezināmu mērķi izlaiž", () => {
  const l = erLayout(schema([
    { name: "klases", columns: [col("id", true)] },
    { name: "skoleni", columns: [col("id", true), col("klase_id", false, "klases"), col("x", false, "nav_tadas")] },
  ]));
  assert.equal(l.edges.length, 1);
  const e = l.edges[0];
  assert.deepEqual([e.from, e.column, e.to], ["skoleni", "klase_id", "klases"]);
  const rowY = l.boxes[1].y + ER_HEAD_H + ER_ROW_H + ER_ROW_H / 2;
  assert.ok(e.d.startsWith(`M${l.boxes[1].x},${rowY} `));
  assert.ok(e.d.endsWith(` ${l.boxes[0].x + ER_BOX_W},${l.boxes[0].y + ER_HEAD_H / 2}`));
});

test("pašatsauce un saite tajā pašā stabiņā paliek SVG platumā", () => {
  const l = erLayout(schema([{ name: "darbinieki", columns: [col("id", true), col("vaditajs", false, "darbinieki")] }]));
  assert.equal(l.edges.length, 1);
  const xs = [...l.edges[0].d.matchAll(/(-?[\d.]+),/g)].map((m) => Number(m[1]));
  assert.ok(Math.max(...xs) <= l.width);
});

test("ER shēmā ne vairāk kā 30 tabulu, pārējās skaita kā paslēptas", () => {
  const tables = Array.from({ length: ER_MAX_TABLES + 4 }, (_, i) => ({ name: `t${i}`, columns: [col("id", true)] }));
  const l = erLayout(schema(tables));
  assert.equal(l.boxes.length, ER_MAX_TABLES);
  assert.equal(l.hidden, 4);
  assert.equal(erLayout(schema([])).boxes.length, 0);
});

test("gari nosaukumi tiek saīsināti ar daudzpunkti", () => {
  assert.equal(clip("abc", 5), "abc");
  assert.equal(clip("abcdefgh", 5), "abcd…");
});

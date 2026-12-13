import { test } from "node:test";
import assert from "node:assert/strict";
import { buildSqlStatus, parseSqlStatus, STATUS_MAX_BYTES, STATUS_MAX_QUERIES, STATUS_MAX_TABLES } from "./sql-status";

const col = (name: string) => ({ name, type: "integer", pk: false, fk: null });

test("buildSqlStatus apgriež tabulas līdz 50 un vaicājumus līdz 10", () => {
  const schema = { tables: Array.from({ length: 60 }, (_, i) => ({ name: `t${i}`, columns: [col("id")] })), functions: [] };
  const history = Array.from({ length: 15 }, (_, i) => `select ${i};`);
  const status = buildSqlStatus(schema, history);
  assert.equal(status.tables.length, STATUS_MAX_TABLES);
  assert.equal(status.queries.length, STATUS_MAX_QUERIES);
  assert.equal(status.queries[0], "select 0;");
});

test("buildSqlStatus izlaiž vaicājumu garāku par 2000 zīmēm un apgriež garus nosaukumus", () => {
  const schema = { tables: [{ name: "x".repeat(80), columns: [{ name: "a", type: "t".repeat(70), pk: true, fk: "b".repeat(90) }] }], functions: [] };
  const status = buildSqlStatus(schema, ["s".repeat(2001), "select 1;"]);
  assert.deepEqual(status.queries, ["select 1;"]);
  assert.equal(status.tables[0].name.length, 63);
  assert.equal(status.tables[0].columns[0].type.length, 63);
  assert.equal(status.tables[0].columns[0].fk?.length, 63);
});

test("parseSqlStatus nederīgu formu rāda kā tukšu", () => {
  assert.deepEqual(parseSqlStatus(null, "x"), { tables: [], queries: [] });
  assert.deepEqual(parseSqlStatus([{ name: 1 }, { name: "a", columns: [col("id")] }], ["q", 2]), {
    tables: [{ name: "a", columns: [col("id")] }],
    queries: ["q"],
  });
});

test("buildSqlStatus nepārgriež emocijzīmi un ietilpst 60 KB", () => {
  const schema = { tables: [{ name: "a".repeat(62) + "😀😀", columns: [col("id")] }], functions: [] };
  const history = Array.from({ length: 10 }, () => "ā😀".repeat(1000));
  const status = buildSqlStatus(schema, history);
  assert.equal(status.tables[0].name, "a".repeat(62) + "😀");
  assert.ok(new TextEncoder().encode(JSON.stringify(status)).length <= STATUS_MAX_BYTES);
  assert.ok(status.queries.length > 0 && status.queries.length < 10);
});

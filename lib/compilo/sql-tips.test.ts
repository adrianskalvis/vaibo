import { test } from "node:test";
import assert from "node:assert/strict";
import { nextSqlTip } from "./sql-tips";
import type { SqlColumn } from "./runner-sql";

const col = (name: string, pk = false, fk: string | null = null): SqlColumn => ({ name, type: "integer", pk, fk });

test("ieteikums: tukšai datubāzei pirmais solis ir tabula", () => {
  assert.equal(nextSqlTip(null).id, "table");
  assert.equal(nextSqlTip({ tables: [], functions: [] }).id, "table");
});

test("ieteikums: tabula bez primārās atslēgas tiek nosaukta", () => {
  const tip = nextSqlTip({ tables: [{ name: "klases", columns: [col("nosaukums")] }], functions: [] });
  assert.equal(tip.id, "pk");
  assert.match(tip.example, /alter table klases/);
});

test("ieteikums: pēc atslēgas nāk ārējā atslēga uz pirmo tabulu", () => {
  const tip = nextSqlTip({ tables: [{ name: "skoleni", columns: [col("id", true)] }], functions: [] });
  assert.equal(tip.id, "fk");
  assert.match(tip.example, /references skoleni\(id\)/);
});

test("ieteikums: saistītām tabulām JOIN pēc īstajiem nosaukumiem", () => {
  const schema = {
    tables: [
      { name: "atzimes", columns: [col("id", true), col("skolens_id", false, "skoleni")] },
      { name: "skoleni", columns: [col("id", true)] },
    ],
    functions: [],
  };
  const tip = nextSqlTip(schema);
  assert.equal(tip.id, "join");
  assert.match(tip.example, /from atzimes c\njoin skoleni p on p\.id = c\.skolens_id/);
});

test("ieteikums: ar funkciju nākamais ir skats", () => {
  const schema = { tables: [{ name: "a", columns: [col("id", true)] }, { name: "b", columns: [col("id", true), col("a_id", false, "a")] }], functions: ["f()"] };
  assert.equal(nextSqlTip(schema).id, "view");
});

test("ieteikums: dīvains tabulas nosaukums ir pēdiņās", () => {
  const tip = nextSqlTip({ tables: [{ name: 'Mana "tabula"', columns: [col("x")] }], functions: [] });
  assert.match(tip.example, /alter table "Mana ""tabula"""/);
});

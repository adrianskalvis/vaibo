// Compilo SQL mācību ieteikums (BACKLOG 32): nākamais solis pēc tā, kas datubāzē jau ir.
// Secība seko tipiskai SQL stundai: tabula, primārā atslēga, otra tabula ar ārējo atslēgu, JOIN un funkcija, skats.
import type { SqlSchema } from "@/lib/compilo/runner-sql";

export type SqlTip = { id: "table" | "pk" | "fk" | "join" | "view"; text: string; example: string };

const TIPS: Record<SqlTip["id"], SqlTip> = {
  table: {
    id: "table",
    text: "Sāc ar tabulu. Katrai rindai vajag unikālu id, to nodrošina PRIMARY KEY.",
    example: "create table skoleni (\n  id serial primary key,\n  vards text not null\n);",
  },
  pk: {
    id: "pk",
    text: "Tabulai {t} nav primārās atslēgas. Bez tās divas vienādas rindas nevar atšķirt.",
    example: "alter table {t} add column id serial primary key;",
  },
  fk: {
    id: "fk",
    text: "Izveido otru tabulu, kas ar FOREIGN KEY atsaucas uz {t}. Tad datubāze neļaus ierakstīt id, kura tabulā {t} nav.",
    example: "create table {t}_piezimes (\n  id serial primary key,\n  {t}_id int references {t}(id),\n  teksts text not null\n);",
  },
  join: {
    id: "join",
    text: "Tabulas {c} un {p} ir saistītas. JOIN parāda abu tabulu rindas vienā rezultātā. Funkcija saglabā vaicājumu datubāzē.",
    example: "select *\nfrom {c} c\njoin {p} p on p.id = c.{fk};\n\ncreate function skaits() returns bigint\nlanguage sql as $$ select count(*) from {c} $$;\n\nselect skaits();",
  },
  view: {
    id: "view",
    text: "Tabulas, atslēgas un funkcija ir gatavas. Nākamais solis: skats (CREATE VIEW) vai trigeris ar plpgsql.",
    example: "create view {t}_saraksts as\nselect * from {t};",
  },
};

// SQL identifikators ieteikumā: pēdiņās, ja nosaukums nav vienkāršs.
function ident(name: string): string {
  return /^[a-z_][a-z0-9_]*$/.test(name) ? name : `"${name.replace(/"/g, '""')}"`;
}

function fill(tip: SqlTip, values: Record<string, string>): SqlTip {
  const put = (s: string) => s.replace(/\{(\w+)\}/g, (_, key: string) => values[key] ?? key);
  return { ...tip, text: put(tip.text), example: put(tip.example) };
}

export function nextSqlTip(schema: SqlSchema | null): SqlTip {
  const tables = schema?.tables ?? [];
  if (tables.length === 0) return TIPS.table;
  const noPk = tables.find((t) => !t.columns.some((c) => c.pk));
  if (noPk) return fill(TIPS.pk, { t: ident(noPk.name) });
  const child = tables.find((t) => t.columns.some((c) => c.fk));
  if (!child) return fill(TIPS.fk, { t: ident(tables[0].name) });
  if ((schema?.functions.length ?? 0) === 0) {
    const fk = child.columns.find((c) => c.fk)!;
    return fill(TIPS.join, { c: ident(child.name), p: ident(fk.fk!), fk: ident(fk.name) });
  }
  return fill(TIPS.view, { t: ident(tables[0].name) });
}

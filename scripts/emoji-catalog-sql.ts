// Ieraksta emoji_catalog INSERT no lib/emoji/data.json (lauks `e`) SQL failā starp marķieriem
// `-- BEGIN GENERATED emoji_catalog` un `-- END GENERATED emoji_catalog`.
// Palaišana: npx tsx scripts/emoji-catalog-sql.ts supabase/migrations/<fails>.sql
// Jau palaistu migrāciju nepārģenerē: jauni emoji nāk jaunā migrācijā.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import data from "../lib/emoji/data.json";

const BEGIN = "-- BEGIN GENERATED emoji_catalog";
const END = "-- END GENERATED emoji_catalog";
const PER_LINE = 12;

function sqlLiteral(value: string): string {
  return `('${value.replace(/'/g, "''")}')`;
}

function buildInsert(emoji: readonly string[]): string {
  const lines: string[] = [];
  for (let i = 0; i < emoji.length; i += PER_LINE) {
    lines.push(emoji.slice(i, i + PER_LINE).map(sqlLiteral).join(", "));
  }
  return [
    `-- ${emoji.length} emoji no lib/emoji/data.json. Ģenerēts ar: npx tsx scripts/emoji-catalog-sql.ts <šis fails>`,
    "insert into emoji_catalog (emoji) values",
    `${lines.join(",\n")}`,
    "on conflict (emoji) do nothing;",
  ].join("\n");
}

function main(): void {
  const target = process.argv[2];
  if (!target) throw new Error("Norādi SQL failu: npx tsx scripts/emoji-catalog-sql.ts <fails.sql>");
  const file = resolve(target);
  const emoji = (data as Array<{ e: string }>).map((x) => x.e);
  if (new Set(emoji).size !== emoji.length) throw new Error("data.json satur dublētas emoji");

  const sql = readFileSync(file, "utf8");
  const start = sql.indexOf(BEGIN);
  const stop = sql.indexOf(END);
  if (start < 0 || stop < start) throw new Error(`Failā nav marķieru ${BEGIN} un ${END}`);

  const next = `${sql.slice(0, start)}${BEGIN}\n${buildInsert(emoji)}\n${sql.slice(stop)}`;
  writeFileSync(file, next);
  console.log(`${emoji.length} emoji ierakstīti ${file}`);
}

main();

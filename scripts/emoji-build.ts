// Uzbūvē lib/emoji/data.json no emojibase-data (Unicode CLDR dati, MIT licence).
// Palaišana: npx tsx scripts/emoji-build.ts. Rezultātu glabā repozitorijā, lai būvei nevajag tīklu.
// Ņem emoji līdz Unicode 13.1: 14. versijas emoji (🫡) Chromium ekrānuzņēmumos attēlojās salauztas, bez ādas toņiem.
import { writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import data from "emojibase-data/en/data.json";
import github from "emojibase-data/en/shortcodes/github.json";
import emojibase from "emojibase-data/en/shortcodes/emojibase.json";

const MAX_VERSION = 13.1;
const COMPONENT_GROUP = 2;
// Nepilngadīgu lietotnē nerādām.
const EXCLUDED = new Set(["🖕"]);
// Birkas, kas meklēšanā neko nepalīdz vai nav piemērotas.
const DROP_TAGS = new Set(["af", "litaf"]);

type Codes = Record<string, string | string[]>;

function codesFor(hexcode: string): string[] {
  const all = [(github as Codes)[hexcode], (emojibase as Codes)[hexcode]].flat().filter((c): c is string => Boolean(c));
  return [...new Set(all)];
}

const out = data
  .filter((e) => e.group !== undefined && e.group !== COMPONENT_GROUP && e.version <= MAX_VERSION && !EXCLUDED.has(e.emoji))
  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
  .map((e) => ({
    e: e.emoji,
    n: e.label,
    g: e.group as number,
    s: codesFor(e.hexcode),
    t: (e.tags ?? []).filter((t) => !DROP_TAGS.has(t)),
  }));

const file = join(resolve(__dirname, ".."), "lib/emoji/data.json");
writeFileSync(file, JSON.stringify(out));
console.log(`${out.length} emoji ierakstīti ${file}`);

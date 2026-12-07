// Emoji meklēšana, īskodi un ":nosaukums" atpazīšana. Tīras funkcijas, bez React.
// Dati (lib/emoji/data.json, 1848 emoji) ielādējas tikai tad, kad izvēlne vai pabeigšana tos prasa.
import { LV_KEYWORDS } from "./lv";

export interface Emoji {
  /** Pati emoji. */
  e: string;
  /** Angļu nosaukums no CLDR. */
  n: string;
  /** Grupa: 0 sejas, 1 cilvēki, 3 daba, 4 ēdiens, 5 vietas, 6 aktivitātes, 7 lietas, 8 simboli, 9 karogi. */
  g: number;
  /** Īskodi bez kolām, piemēram "fire". */
  s: string[];
  /** Angļu birkas meklēšanai. */
  t: string[];
}

export const DEFAULT_QUICK = ["👍", "😂", "🔥"] as const;
export const MAX_RESULTS = 60;
const MIN_TOKEN = 2;

let cache: Promise<Emoji[]> | null = null;

export function loadEmoji(): Promise<Emoji[]> {
  cache ??= import("./data.json").then((m) => m.default as Emoji[]);
  return cache;
}

const norm = (s: string) => s.toLocaleLowerCase("lv").normalize("NFC");

function score(emoji: Emoji, q: string): number {
  if (emoji.s.includes(q)) return 100;
  const lv = LV_KEYWORDS[emoji.e] ?? [];
  if (lv.some((w) => norm(w) === q)) return 95;
  if (emoji.s.some((s) => s.startsWith(q))) return 80;
  if (lv.some((w) => norm(w).startsWith(q))) return 75;
  const label = emoji.n.toLowerCase();
  if (label.split(/\s+/).some((w) => w.startsWith(q))) return 60;
  if (emoji.t.some((t) => t.startsWith(q))) return 40;
  if (label.includes(q) || emoji.s.some((s) => s.includes(q))) return 20;
  return 0;
}

// Meklē pēc īskoda, latviešu vārda, angļu nosaukuma un birkām. Labākie pirmie, sākotnējā secība pie vienāda punktu skaita.
export function searchEmoji(list: Emoji[], query: string, limit = MAX_RESULTS): Emoji[] {
  const q = norm(query.trim().replace(/^:|:$/g, ""));
  if (!q) return [];
  return list
    .map((emoji, i) => ({ emoji, i, s: score(emoji, q) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .slice(0, limit)
    .map((x) => x.emoji);
}

// Īskods uz emoji: vispirms angļu (":fire:"), tad latviešu pirmais vārds (":uguns:").
export function emojiForShortcode(list: Emoji[], code: string): string | null {
  const c = norm(code);
  const en = list.find((x) => x.s.includes(c));
  if (en) return en.e;
  const lv = Object.entries(LV_KEYWORDS).find(([, words]) => words[0] && norm(words[0]) === c);
  return lv ? lv[0] : null;
}

// Galvenais īskods, ko rāda pabeigšanā.
export function primaryCode(emoji: Emoji): string {
  return emoji.s[0] ?? emoji.n.replace(/\s+/g, "_");
}

export interface ShortcodeToken {
  query: string;
  start: number;
  end: number;
}

// Vārds ar kolu pirms kursora: "sveiki :fi" dod { query: "fi" }. Kolai jābūt rindas sākumā vai pēc atstarpes,
// lai "12:30" un "http://" neatver ieteikumus.
const CODE_CHARS = "a-z0-9_+\\-āčēģīķļņšūž";
const TOKEN = new RegExp(`(^|\\s):([${CODE_CHARS}]+)$`, "i");

export function shortcodeToken(text: string, caret: number): ShortcodeToken | null {
  const before = text.slice(0, caret);
  const m = before.match(TOKEN);
  if (!m || m[2].length < MIN_TOKEN) return null;
  return { query: m[2], start: caret - m[2].length - 1, end: caret };
}

// Visi pabeigtie ":kods:" tekstā kļūst par emoji. Nezināmi kodi paliek, kā ir.
const FULL_CODE = new RegExp(`:([${CODE_CHARS}]{2,}):`, "gi");

export function replaceShortcodes(list: Emoji[], text: string): string {
  if (!text.includes(":")) return text;
  // "12:100:" ir laiks vai skaitlis, ne īskods: pirms kolas nedrīkst būt burts vai cipars.
  return text.replace(FULL_CODE, (whole, code: string, offset: number) =>
    offset > 0 && /[a-z0-9]/i.test(text[offset - 1]) ? whole : (emojiForShortcode(list, code) ?? whole),
  );
}

// Ievieto tekstu kursora vietā. Atgriež jauno tekstu un kursora pozīciju.
export function insertAt(text: string, start: number, end: number, insert: string): { text: string; caret: number } {
  return { text: text.slice(0, start) + insert + text.slice(end), caret: start + insert.length };
}

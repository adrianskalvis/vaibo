import "server-only";
// Servera pārbaude: reakcijai der tikai emoji no lib/emoji/data.json. Datubāzes CHECK atsaka burtus un HTML,
// šis atsaka arī jebkuru citu Unicode virkni, kas nav emoji.
import data from "./data.json";

const CATALOG: ReadonlySet<string> = new Set((data as Array<{ e: string }>).map((x) => x.e));

export function isKnownEmoji(value: string): boolean {
  return CATALOG.has(value);
}

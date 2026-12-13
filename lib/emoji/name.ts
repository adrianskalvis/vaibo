import type { Emoji } from "@/lib/emoji";
import { LV_KEYWORDS } from "@/lib/emoji/lv";

// Nosaukums ekrāna lasītājam un zem režģa: latviski, ja ir, citādi angļu CLDR nosaukums.
// Ja sarakstā ir frāze, kas sākas ar pirmo vārdu ("zila" un "zila sirds"), nolasa frāzi.
// Atsevišķā failā, lai `:nosaukums` pabeigšana neielādē visu emoji izvēlni (punkts 34).
export function emojiName(emoji: Pick<Emoji, "e" | "n">): string {
  const words = LV_KEYWORDS[emoji.e];
  if (!words?.[0]) return emoji.n;
  return words.find((w) => w.startsWith(`${words[0]} `)) ?? words[0];
}

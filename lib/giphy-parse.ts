// GIPHY atbildes pārbaude. Atsevišķi no lib/giphy.ts, lai to var testēt bez Next.js (npm run test:unit).
import { isGifId, type Gif } from "./gif";

// Nepilngadīgi lietotāji: der tikai g un pg, arī ja GIPHY meklēšanā kaut ko palaiž garām.
export const ALLOWED_RATINGS = ["g", "pg"] as const;
export type GifRating = (typeof ALLOWED_RATINGS)[number];

const MAX_TITLE = 140;
const MAX_SIDE = 4000;

export interface VettedGif extends Gif {
  rating: GifRating;
}

interface RawGif {
  id?: unknown;
  title?: unknown;
  rating?: unknown;
  images?: { original?: { width?: unknown; height?: unknown } };
}

const side = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number.parseInt(v, 10) : Number.NaN;
  return Number.isInteger(n) && n >= 1 && n <= MAX_SIDE ? n : null;
};

const isAllowedRating = (v: unknown): v is GifRating => typeof v === "string" && (ALLOWED_RATINGS as readonly string[]).includes(v);

// Virsraksts kalpo kā alt teksts. Bez vadības, neredzamajām un teksta virziena zīmēm, ne garāks par 140 zīmēm.
function cleanTitle(v: unknown): string {
  if (typeof v !== "string") return "";
  const plain = v.replace(/[\u0000-\u001f\u007f-\u009f\u061c\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g, "").trim();
  return [...plain].slice(0, MAX_TITLE).join("");
}

export function parseGif(raw: unknown): VettedGif | null {
  if (!raw || typeof raw !== "object") return null;
  const g = raw as RawGif;
  if (!isGifId(g.id) || !isAllowedRating(g.rating)) return null;
  const width = side(g.images?.original?.width);
  const height = side(g.images?.original?.height);
  if (!width || !height) return null;
  return { id: g.id, title: cleanTitle(g.title), width, height, rating: g.rating };
}

export function parseGifList(json: unknown): VettedGif[] {
  const data = (json as { data?: unknown } | null)?.data;
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  return data.flatMap((raw) => {
    const gif = parseGif(raw);
    if (!gif || seen.has(gif.id)) return [];
    seen.add(gif.id);
    return [gif];
  });
}

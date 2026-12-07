// GIF kopīgās lietas pārlūkam un serverim (BACKLOG punkts 4).
// Datubāzē glabā tikai GIPHY ID. Attēla adresi vienmēr būvē no ID, tāpēc lietotājs nevar ielikt svešu saiti.

export interface Gif {
  id: string;
  title: string;
  width: number;
  height: number;
}

export const GIF_ID = /^[A-Za-z0-9]{5,40}$/;

export const isGifId = (value: unknown): value is string => typeof value === "string" && GIF_ID.test(value);

// GIPHY izmēri (images.*): izvēlnē fixed_width_downsampled (200w_d, apmēram 20 līdz 50 KB, lai 24 sīktēli
// telefonā ielādējas ātri), ziņā fixed_height (200), nekustīgs kadrs fixed_height_still (prefers-reduced-motion).
export type GifSize = "thumb" | "message" | "still";

const FILE: Record<GifSize, string> = {
  thumb: "200w_d.webp",
  message: "200.webp",
  still: "200_s.gif",
};

export const GIF_HOST = "https://media.giphy.com";

export function gifSrc(id: string, size: GifSize): string {
  if (!isGifId(id)) throw new Error("Nepareizs GIF ID");
  return `${GIF_HOST}/media/${id}/${FILE[size]}`;
}

export const GIF_CATEGORIES = [
  { slug: "populari", label: "Populārie", query: null },
  { slug: "smiekligi", label: "Smieklīgie", query: "funny" },
  { slug: "kods", label: "Kods", query: "coding" },
  { slug: "kaki", label: "Kaķi", query: "cats" },
  { slug: "reakcijas", label: "Reakcijas", query: "reaction" },
] as const;

export type GifCategory = (typeof GIF_CATEGORIES)[number]["slug"];

export const isGifCategory = (value: unknown): value is GifCategory => GIF_CATEGORIES.some((c) => c.slug === value);

// Ziņā GIF ir ne augstāks par 200 px un ne platāks par 320 px, proporcijas saglabājas.
const MAX_H = 200;
const MAX_W = 320;

export function gifBox(gif: Pick<Gif, "width" | "height">): { width: number; height: number } {
  const ratio = gif.width > 0 && gif.height > 0 ? gif.width / gif.height : 1;
  const height = Math.min(MAX_H, Math.round(MAX_W / ratio));
  return { width: Math.round(height * ratio), height };
}

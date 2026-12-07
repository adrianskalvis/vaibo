// GIPHY API serverī (BACKLOG punkts 4). Atslēga paliek serverī, pārlūks sauc /api/gif.
// Meklē ar rating=pg. Pirms GIF nonāk ziņā, serveris to pārbauda vēlreiz pēc ID un ieraksta giphy_gifs.
// Tabulā raksta tikai servisa atslēga, un ziņu gif_id ir ārējā atslēga uz to (migrācija v12).
import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { flags, serverEnv } from "@/lib/env";
import { GIF_CATEGORIES, isGifId, type Gif, type GifCategory } from "@/lib/gif";
import { parseGif, parseGifList, type VettedGif } from "@/lib/giphy-parse";
import { createRateLimiter } from "@/lib/rate-limit";

const API = "https://api.giphy.com/v1/gifs";
export const GIF_PAGE = 24;
const MAX_OFFSET = 240;
const CACHE_MS = 10 * 60 * 1000;
const CACHE_MAX = 300;
const TIMEOUT_MS = 6000;

// 40 meklējumi minūtē cilvēkam: ritināšana un rakstīšana ietilpst, skripts ne.
export const allowGifSearch = createRateLimiter(40, 60_000);
// Jaunu (vēl nepārbaudītu) GIF pārbaude pret GIPHY: 20 minūtē cilvēkam.
const allowGifLookup = createRateLimiter(20, 60_000);

const cache = new Map<string, { at: number; gifs: VettedGif[] }>();

function remember(key: string, gifs: VettedGif[]): void {
  cache.delete(key);
  cache.set(key, { at: Date.now(), gifs });
  if (cache.size > CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
}

async function callGiphy(path: string, params: Record<string, string>): Promise<unknown> {
  const url = new URL(`${API}/${path}`);
  url.search = new URLSearchParams({ ...params, api_key: serverEnv.giphyKey }).toString();
  const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
  // Atslēga ir URL, tāpēc kļūdā rāda tikai ceļu un statusu.
  if (!res.ok) throw new Error(`GIPHY ${path} HTTP ${res.status}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export type GifSearch = { query: string } | { category: GifCategory };

export async function searchGifs(search: GifSearch, offset: number): Promise<Gif[]> {
  if (!flags.giphy) return [];
  const safeOffset = Math.min(Math.max(0, Math.trunc(offset)), MAX_OFFSET);
  const query = "query" in search ? search.query : GIF_CATEGORIES.find((c) => c.slug === search.category)?.query ?? null;
  const key = `${query ?? "trending"}|${safeOffset}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.gifs.map(toGif);

  const common = { limit: String(GIF_PAGE), offset: String(safeOffset), rating: "pg", bundle: "messaging_non_clips" };
  const json = query ? await callGiphy("search", { ...common, q: query, lang: "en" }) : await callGiphy("trending", common);
  const gifs = parseGifList(json);
  remember(key, gifs);
  return gifs.map(toGif);
}

const toGif = ({ id, title, width, height }: VettedGif): Gif => ({ id, title, width, height });

export type VetResult = { ok: true; gif: Gif } | { ok: false; error: string };

// Pārbauda GIF pirms saglabāšanas: vispirms giphy_gifs, tad GIPHY pēc ID. Atgriež izmērus no servera, ne no pārlūka.
export async function vetGif(id: string, userId: string): Promise<VetResult> {
  if (!isGifId(id)) return { ok: false, error: "Šo GIF nevar izmantot. Izvēlies citu." };
  const admin = createAdminClient();
  const { data: known, error } = await admin.from("giphy_gifs").select("id, title, width, height").eq("id", id).maybeSingle();
  if (error) {
    console.error("vetGif select", error.message);
    return { ok: false, error: "GIF neaizgāja. Pamēģini vēlreiz." };
  }
  if (known) return { ok: true, gif: known as Gif };
  if (!flags.giphy) return { ok: false, error: "GIF vēl nav pieslēgti." };
  if (!allowGifLookup(userId)) return { ok: false, error: "Pārāk daudz GIF. Pagaidi minūti." };

  let gif: VettedGif | null = null;
  try {
    gif = parseGif((await callGiphy(id, {}) as { data?: unknown } | null)?.data);
  } catch (err) {
    console.error("vetGif lookup", err instanceof Error ? err.message : "nezināma kļūda");
    return { ok: false, error: "GIPHY neatbild. Pamēģini vēlāk." };
  }
  // GIPHY atbild arī uz ceļiem kā "random" vai "trending". Der tikai tieši pieprasītais ID.
  if (!gif || gif.id !== id) return { ok: false, error: "Šo GIF nevar izmantot. Izvēlies citu." };

  const { error: upsertError } = await admin.from("giphy_gifs").upsert(gif, { onConflict: "id", ignoreDuplicates: true });
  if (upsertError) {
    console.error("vetGif upsert", upsertError.message);
    return { ok: false, error: "GIF neaizgāja. Pamēģini vēlreiz." };
  }
  return { ok: true, gif: toGif(gif) };
}

// GIF dati ierakstu sarakstam: viens vaicājums visiem ID. giphy_gifs lasa arī viesis (publiski GIPHY dati).
export async function gifsById(sb: SupabaseClient, ids: Array<string | null | undefined>): Promise<Record<string, Gif>> {
  const unique = [...new Set(ids.filter((v): v is string => Boolean(v)))];
  if (!unique.length) return {};
  const { data, error } = await sb.from("giphy_gifs").select("id, title, width, height").in("id", unique);
  if (error) console.error("gifsById", error.message);
  return Object.fromEntries(((data ?? []) as Gif[]).map((g) => [g.id, g]));
}

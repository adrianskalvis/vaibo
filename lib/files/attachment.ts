// Faila dati, ko rāda ziņā, tēmā un atbildē. Kopīgi serverim un pārlūkam.
import type { SupabaseClient } from "@supabase/supabase-js";
import { ATTACHMENT_BUCKET } from "@/lib/files/inspect";
import { SIGNED_TTL_S } from "@/lib/files/signed-url";

export interface Attachment {
  id: string;
  path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  url: string | null;
}

export const ATTACHMENT_COLUMNS = "id, path, file_name, mime_type, size_bytes, width, height";

// Saites izsniedz tas pats klients, kas lasīja rindas, tāpēc Storage politika pārbauda tiesības vēlreiz.
// Saite ir skatīšanai (failu skatītājs, punkts 27). Lejupielādes saiti būvē `downloadUrl` (lib/files/preview.ts).
// HTML fails netiek atvērts kā lapa: Storage to atdod kā text/plain, un tas ir cits domēns.
//
// Kešs serverī (punkts 34): Storage parakstīšana ir lēnākā čata lapas kārta (~350 ms). Saiti atkārto
// SIGNED_CACHE_MS, tātad tai vēl ir vismaz 10 no 15 minūtēm. Drošība: kešu skatās tikai rindām, kuras šis
// lietotājs tikko izlasīja caur RLS (`read_attachments`). Storage politika `attachments_read` un rindas
// politika abas ir `attachment_visible(id, auth.uid())`, tāpēc kešs nedod piekļuvi, kuras nav.
// Saitei no keša vienmēr paliek vismaz 10 minūtes, arī ja SIGNED_TTL_S kādreiz mainīsies.
const SIGNED_MIN_LEFT_S = 10 * 60;
const SIGNED_CACHE_MS = Math.max(0, SIGNED_TTL_S - SIGNED_MIN_LEFT_S) * 1000;
const SIGNED_CACHE_MAX = 2000;
const signedCache = new Map<string, { url: string; until: number }>();

function cachedUrl(path: string, now: number): string | null {
  const hit = signedCache.get(path);
  if (!hit) return null;
  if (hit.until > now) return hit.url;
  signedCache.delete(path);
  return null;
}

function rememberUrl(path: string, url: string, now: number): void {
  // Map glabā ievietošanas secību: dzēšot pirms ievietošanas, svaigākais ieraksts ir beigās.
  // Pilnā kešā ārā iet vecākais, lai atmiņa neaug bez robežām.
  signedCache.delete(path);
  if (signedCache.size >= SIGNED_CACHE_MAX) signedCache.delete(signedCache.keys().next().value as string);
  signedCache.set(path, { url, until: now + SIGNED_CACHE_MS });
}

export async function signAttachments(
  sb: SupabaseClient,
  rows: ReadonlyArray<Omit<Attachment, "url">>,
  { cache = true }: { cache?: boolean } = {},
): Promise<Record<string, Attachment>> {
  if (!rows.length) return {};
  // `cache: false`: rindas nav lasītas caur RLS (piemēram, tikko saglabāts fails no servisa klienta).
  const onServer = cache && SIGNED_CACHE_MS > 0 && typeof window === "undefined";
  const now = Date.now();
  const urlByPath = new Map<string, string>();
  if (onServer) {
    for (const row of rows) {
      const url = cachedUrl(row.path, now);
      if (url) urlByPath.set(row.path, url);
    }
  }
  const missing = [...new Set(rows.map((row) => row.path).filter((path) => !urlByPath.has(path)))];
  if (missing.length) {
    // Viens Storage pieprasījums visām trūkstošajām saitēm (agrāk viens pieprasījums katram failam).
    const { data, error } = await sb.storage.from(ATTACHMENT_BUCKET).createSignedUrls(missing, SIGNED_TTL_S);
    if (error) console.error("signAttachments", error.message);
    for (const d of data ?? []) {
      if (d.error || !d.path || !d.signedUrl) continue;
      urlByPath.set(d.path, d.signedUrl);
      if (onServer) rememberUrl(d.path, d.signedUrl, now);
    }
  }
  return Object.fromEntries(rows.map((row) => [row.id, { ...row, url: urlByPath.get(row.path) ?? null }]));
}

export async function attachmentsById(
  sb: SupabaseClient,
  ids: ReadonlyArray<string | null | undefined>,
): Promise<Record<string, Attachment>> {
  const unique = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (!unique.length) return {};
  const { data, error } = await sb.from("attachments").select(ATTACHMENT_COLUMNS).in("id", unique);
  if (error) console.error("attachmentsById", error.message);
  return signAttachments(sb, (data ?? []) as Array<Omit<Attachment, "url">>);
}

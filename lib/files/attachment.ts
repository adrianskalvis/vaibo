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
export async function signAttachments(
  sb: SupabaseClient,
  rows: ReadonlyArray<Omit<Attachment, "url">>,
): Promise<Record<string, Attachment>> {
  if (!rows.length) return {};
  // Viens Storage pieprasījums visām saitēm (agrāk viens pieprasījums katram failam).
  const { data, error } = await sb.storage
    .from(ATTACHMENT_BUCKET)
    .createSignedUrls(rows.map((row) => row.path), SIGNED_TTL_S);
  if (error) console.error("signAttachments", error.message);
  const urlByPath = new Map((data ?? []).filter((d) => !d.error && d.path).map((d) => [d.path as string, d.signedUrl]));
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

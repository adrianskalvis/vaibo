// Faila dati, ko rāda ziņā, tēmā un atbildē. Kopīgi serverim un pārlūkam.
import type { SupabaseClient } from "@supabase/supabase-js";
import { ATTACHMENT_BUCKET } from "@/lib/files/inspect";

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

// Parakstīta saite derīga 6 stundas: čats var būt atvērts visu vakaru.
const SIGNED_TTL_S = 6 * 60 * 60;

// Saites izsniedz tas pats klients, kas lasīja rindas, tāpēc Storage politika pārbauda tiesības vēlreiz.
// Saite ir skatīšanai (failu skatītājs, punkts 27). Lejupielādes saiti būvē `downloadUrl` (lib/files/preview.ts).
// HTML fails netiek atvērts kā lapa: Storage to atdod kā text/plain, un tas ir cits domēns.
export async function signAttachments(
  sb: SupabaseClient,
  rows: ReadonlyArray<Omit<Attachment, "url">>,
): Promise<Record<string, Attachment>> {
  const entries = await Promise.all(
    rows.map(async (row) => {
      const { data, error } = await sb.storage
        .from(ATTACHMENT_BUCKET)
        .createSignedUrl(row.path, SIGNED_TTL_S);
      if (error) console.error("signAttachments", error.message);
      return [row.id, { ...row, url: data?.signedUrl ?? null }] as const;
    }),
  );
  return Object.fromEntries(entries);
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

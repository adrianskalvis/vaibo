"use server";

import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getSession, getAuthUser } from "@/lib/data/me";
import { createAdminClient } from "@/lib/supabase/admin";
import { createRateLimiter } from "@/lib/rate-limit";
import { signAttachments, type Attachment } from "@/lib/files/attachment";
import { hasLocationData } from "@/lib/files/media-meta";
import {
  ATTACHMENT_BUCKET,
  EXTENSION,
  FILE_TYPE_ERROR,
  MAX_FILE_BYTES,
  cleanFileName,
  hasExif,
  isImageMime,
  nameForMime,
  parseAttachmentPath,
  sniffMime,
} from "@/lib/files/inspect";
import type { ActionResult } from "@/lib/types";

const MEDIA_LOCATION_ERROR =
  "Failā ir atrašanās vietas dati. Izslēdz atrašanās vietu kameras vai diktofona lietotnē vai sūti citu failu.";

// 20 faili minūtē cilvēkam. Storage politika atsevišķi ļauj 20 failus 10 minūtēs.
const allowRegister = createRateLimiter(20, 60_000);

const registerSchema = z.object({
  path: z.string().max(200),
  fileName: z.string().min(1).max(300),
  width: z.number().int().min(1).max(10000).optional(),
  height: z.number().int().min(1).max(10000).optional(),
});

// Augšupielādes ceļš: pārlūks augšupielādē pats (Vercel funkcijai 10 MB ir par daudz), serveris izdomā nosaukumu.
export async function newAttachmentPath(clubId: string, mime: string): Promise<ActionResult<{ path: string }>> {
  if (!z.uuid().safeParse(clubId).success) return { ok: false, error: "Nepareizi dati." };
  const ext = EXTENSION[mime as keyof typeof EXTENSION];
  if (!ext) return { ok: false, error: FILE_TYPE_ERROR };
  const { user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  return { ok: true, data: { path: `${clubId}/${user.id}/${randomUUID()}.${ext}` } };
}

async function rejectUpload(path: string, error: string): Promise<ActionResult<Attachment>> {
  const { error: rmError } = await createAdminClient().storage.from(ATTACHMENT_BUCKET).remove([path]);
  if (rmError) console.error("registerAttachment remove", rmError.message);
  return { ok: false, error };
}

// Pēc augšupielādes: serveris nolasa failu, nosaka tipu pēc baitiem, atsaka attēlus ar EXIF un ieraksta attachments.
// Storage politika jau pārbaudīja, ka ceļš ir lietotāja mapē grupā, kurā viņš ir biedrs. Te pārbauda vēlreiz.
export async function registerAttachment(input: z.input<typeof registerSchema>): Promise<ActionResult<Attachment>> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Nepareizi dati." };
  // Servisa atslēgas ceļš: lietotāju pārbauda Auth serveris (getAuthUser), ne tikai JWT paraksts (punkts 34).
  const [{ sb }, user] = await Promise.all([getSession(), getAuthUser()]);
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const where = parseAttachmentPath(parsed.data.path);
  if (!where || where.userId !== user.id) return { ok: false, error: "Nepareizi dati." };
  if (!allowRegister(user.id)) return { ok: false, error: "Pārāk daudz failu. Pagaidi minūti." };

  const admin = createAdminClient();
  // Jau reģistrētu failu otrreiz nepārbauda un nedzēš: citādi atkārtots izsaukums izdzēstu failu, par kuru ziņots.
  const { data: existing } = await admin.from("attachments").select("id").eq("path", parsed.data.path).maybeSingle();
  if (existing) return { ok: false, error: "Šis fails jau ir saglabāts." };
  const { data: member } = await admin
    .from("club_members")
    .select("club_id")
    .eq("club_id", where.clubId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!member) return rejectUpload(parsed.data.path, "Failus var sūtīt tikai grupas biedri. Spied \"Iekšā\" un pamēģini vēlreiz.");

  const { data: blob, error } = await admin.storage.from(ATTACHMENT_BUCKET).download(parsed.data.path);
  if (error || !blob) {
    console.error("registerAttachment download", error?.message);
    return { ok: false, error: "Fails neaugšupielādējās. Pamēģini vēlreiz." };
  }
  if (blob.size === 0 || blob.size > MAX_FILE_BYTES) return rejectUpload(parsed.data.path, "Fails ir tukšs vai lielāks par 10 MB. Izvēlies citu.");

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const fileName = cleanFileName(parsed.data.fileName);
  const mime = sniffMime(bytes, fileName);
  const declared = blob.type.split(";")[0].trim();
  // Storage atdod failu ar tipu, ko norādīja pārlūks. Ja tas nesakrīt ar saturu, fails netiek pieņemts.
  if (!mime || mime !== declared || EXTENSION[mime] !== where.ext) {
    return rejectUpload(parsed.data.path, FILE_TYPE_ERROR);
  }
  const shownName = nameForMime(fileName, mime);
  if (hasExif(bytes, mime)) return rejectUpload(parsed.data.path, "Attēlā palika atrašanās vietas dati. Pamēģini vēlreiz.");
  if (hasLocationData(bytes, mime)) return rejectUpload(parsed.data.path, MEDIA_LOCATION_ERROR);

  const image = isImageMime(mime) && parsed.data.width && parsed.data.height;
  const { data: saved, error: insertError } = await admin
    .from("attachments")
    .insert({
      uploader_id: user.id,
      club_id: where.clubId,
      path: parsed.data.path,
      file_name: shownName,
      mime_type: mime,
      size_bytes: blob.size,
      width: image ? parsed.data.width : null,
      height: image ? parsed.data.height : null,
    })
    .select("id, path, file_name, mime_type, size_bytes, width, height")
    .single();
  if (insertError?.code === "23505") return { ok: false, error: "Šis fails jau ir saglabāts." };
  if (insertError || !saved) {
    console.error("registerAttachment insert", insertError?.message);
    return rejectUpload(parsed.data.path, "Fails netika saglabāts. Pamēģini vēlreiz.");
  }
  // Saiti paraksta lietotāja klients: Storage politika ļauj augšupielādētājam redzēt savu failu pirms nosūtīšanas.
  const signed = await signAttachments(sb, [saved], { cache: false });
  return { ok: true, data: signed[saved.id] };
}

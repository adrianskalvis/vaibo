"use client";
// Augšupielāde pārlūkā (BACKLOG punkts 5): pārbauda izmēru un tipu, attēlus pārkodē bez EXIF,
// augšupielādē tieši Supabase Storage un tad lūdz serveri failu pārbaudīt un ierakstīt.
import { loadBrowserClient } from "@/lib/supabase/client";
import { newAttachmentPath, registerAttachment } from "@/lib/actions/files";
import type { Attachment } from "@/lib/files/attachment";
import {
  ATTACHMENT_BUCKET,
  EXTENSION,
  FILE_TYPE_ERROR,
  MAX_FILE_BYTES,
  MIME_TYPES,
  TEXT_EXTENSIONS,
  extensionOf,
  isMediaMime,
  type AttachmentMime,
} from "@/lib/files/inspect";

const MAX_SIDE = 4096;
const JPEG_QUALITY = 0.9;

export type UploadResult = { ok: true; attachment: Attachment } | { ok: false; error: string };

interface Prepared {
  blob: Blob;
  mime: AttachmentMime;
  name: string;
  width?: number;
  height?: number;
}

// Video un audio pēc pārlūka tipa vai paplašinājuma (.mp3 pārlūki sauc arī "audio/mp3", .wav arī "audio/x-wav").
function mediaMimeFor(type: string, ext: string): AttachmentMime | null {
  const known = MIME_TYPES.find((m) => isMediaMime(m) && (m === type || EXTENSION[m] === ext));
  return known ?? null;
}

function mimeFor(file: File): AttachmentMime | null {
  const ext = extensionOf(file.name);
  if (["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type)) return file.type as AttachmentMime;
  if (file.type === "application/pdf" || ext === "pdf") return "application/pdf";
  if (file.type === "application/zip" || file.type === "application/x-zip-compressed" || ext === "zip") return "application/zip";
  if (ext === "json") return "application/json";
  const media = mediaMimeFor(file.type, ext);
  if (media) return media;
  if ((TEXT_EXTENSIONS as readonly string[]).includes(ext)) return "text/plain";
  return null;
}

function canvasBlob(canvas: HTMLCanvasElement, mime: string): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mime, JPEG_QUALITY));
}

// Pārkodēšana caur canvas atstāj tikai pikseļus: EXIF (arī atrašanās vieta), XMP un komentāri pazūd.
// Pagrieziens no EXIF tiek pielietots pirms tam (imageOrientation), tāpēc bilde nestāv uz sāniem.
async function reencode(file: File, mime: AttachmentMime): Promise<Prepared | null> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bitmap) return null;
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  let out = await canvasBlob(canvas, mime);
  let outMime = mime;
  // Liela ekrānuzņēmuma PNG var pārsniegt 10 MB. Tad WebP.
  if (out && out.size > MAX_FILE_BYTES && mime === "image/png") {
    out = await canvasBlob(canvas, "image/webp");
    outMime = "image/webp";
  }
  if (!out || out.type !== outMime) return null;
  const base = file.name.replace(/\.[^.]+$/, "") || "attels";
  const ext = outMime === "image/jpeg" ? "jpg" : outMime.split("/")[1];
  return { blob: out, mime: outMime, name: `${base}.${ext}`, width: canvas.width, height: canvas.height };
}

async function gifSize(file: File): Promise<{ width?: number; height?: number }> {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return {};
  const size = { width: bitmap.width, height: bitmap.height };
  bitmap.close();
  return size;
}

// Ielīmētam attēlam nav nosaukuma ("image.png"). Dod saprotamu.
export function pastedName(file: File): string {
  if (file.name && file.name !== "image.png") return file.name;
  const stamp = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, "");
  return `ekranuzņēmums-${stamp}.${extensionOf(file.name) || "png"}`;
}

async function prepare(file: File): Promise<Prepared | { error: string }> {
  if (file.size === 0) return { error: "Fails ir tukšs. Izvēlies citu." };
  if (file.size > MAX_FILE_BYTES) return { error: "Fails ir lielāks par 10 MB. Izvēlies mazāku." };
  const mime = mimeFor(file);
  if (!mime) return { error: FILE_TYPE_ERROR };
  if (mime === "image/gif") return { blob: new Blob([file], { type: mime }), mime, name: file.name, ...(await gifSize(file)) };
  if (mime.startsWith("image/")) {
    const out = await reencode(file, mime);
    return out ?? { error: "Šo attēlu neizdevās atvērt. Saglabā to kā PNG vai JPG un pamēģini vēlreiz." };
  }
  // supabase-js sūta Blob tipu, ne contentType opciju. main.py pārlūkā ir text/x-python, Storage pieņem tikai text/plain.
  return { blob: new Blob([file], { type: mime }), mime, name: file.name };
}

export async function uploadAttachment(file: File, clubId: string): Promise<UploadResult> {
  const prepared = await prepare(file);
  if ("error" in prepared) return { ok: false, error: prepared.error };
  if (prepared.blob.size > MAX_FILE_BYTES) return { ok: false, error: "Fails ir lielāks par 10 MB. Izvēlies mazāku." };

  const pathRes = await newAttachmentPath(clubId, prepared.mime);
  if (!pathRes.ok || !pathRes.data) return { ok: false, error: pathRes.error ?? "Fails neaugšupielādējās. Pamēģini vēlreiz." };
  const path = pathRes.data.path;

  const { error } = await (await loadBrowserClient())
    .storage.from(ATTACHMENT_BUCKET)
    .upload(path, prepared.blob, { contentType: prepared.mime, upsert: false, cacheControl: "3600" });
  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("row-level security") || msg.includes("unauthorized")) {
      return { ok: false, error: "Failus var sūtīt tikai grupas biedri, līdz 20 failiem 10 minūtēs. Ja esi biedrs, pagaidi pāris minūtes." };
    }
    if (msg.includes("size")) return { ok: false, error: "Fails ir lielāks par 10 MB. Izvēlies mazāku." };
    if (msg.includes("mime")) return { ok: false, error: FILE_TYPE_ERROR };
    return { ok: false, error: "Fails neaugšupielādējās. Pamēģini vēlreiz." };
  }

  const res = await registerAttachment({ path, fileName: prepared.name, width: prepared.width, height: prepared.height });
  if (!res.ok || !res.data) return { ok: false, error: res.error ?? "Fails netika saglabāts. Pamēģini vēlreiz." };
  return { ok: true, attachment: res.data };
}

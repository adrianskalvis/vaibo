"use client";
// Profila bilde pārlūkā: atver attēlu, izgriež izvēlēto kvadrātu un pārkodē uz 512 x 512.
// Pārkodēšana caur canvas atstāj tikai pikseļus: EXIF (arī atrašanās vieta) un citi metadati pazūd.
import { AVATAR_SIDE, MAX_AVATAR_BYTES, MAX_SOURCE_BYTES, sourceRect, type Crop } from "@/lib/avatar/rules";

const QUALITIES = [0.9, 0.8, 0.65] as const;

// Fails, nevis ImageBitmap: React izstrādes režīmā efekta tīrīšana notiek arī uzreiz pēc ielādes,
// un aizvērts bitmap saglabājot meta "The image source is detached" (atrasts 08.12., cikls 17).
export interface OpenedImage {
  file: File;
  url: string;
  width: number;
  height: number;
}

export type OpenResult = { ok: true; image: OpenedImage } | { ok: false; error: string };

export async function openImage(file: File): Promise<OpenResult> {
  if (!file.type.startsWith("image/")) return { ok: false, error: "Der tikai JPG, PNG, WebP vai GIF bilde." };
  if (file.size > MAX_SOURCE_BYTES) return { ok: false, error: "Bilde ir lielāka par 15 MB. Izvēlies mazāku." };
  // Pagrieziens no EXIF tiek pielietots, tāpēc telefona foto nestāv uz sāniem.
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bitmap) return { ok: false, error: "Šo bildi neizdevās atvērt. Saglabā to kā JPG vai PNG un pamēģini vēlreiz." };
  const { width, height } = bitmap;
  bitmap.close();
  return { ok: true, image: { file, url: URL.createObjectURL(file), width, height } };
}

export function closeImage(image: OpenedImage) {
  URL.revokeObjectURL(image.url);
}

const toBlob = (canvas: HTMLCanvasElement, mime: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mime, quality));

// WebP, ja pārlūks to prot (Safari ne vienmēr), citādi JPEG. Kvalitāti samazina, līdz bilde ir zem 2 MB.
export async function encodeAvatar(image: OpenedImage, crop: Crop, view: number): Promise<Blob | null> {
  const bitmap = await createImageBitmap(image.file, { imageOrientation: "from-image" }).catch(() => null);
  if (!bitmap) return null;
  const { sx, sy, size } = sourceRect(crop, image.width, image.height, view);
  const canvas = document.createElement("canvas");
  canvas.width = AVATAR_SIDE;
  canvas.height = AVATAR_SIDE;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, sx, sy, size, size, 0, 0, AVATAR_SIDE, AVATAR_SIDE);
  }
  bitmap.close();
  if (!ctx) return null;
  for (const quality of QUALITIES) {
    const webp = await toBlob(canvas, "image/webp", quality);
    const blob = webp?.type === "image/webp" ? webp : await toBlob(canvas, "image/jpeg", quality);
    if (blob && blob.size <= MAX_AVATAR_BYTES) return blob;
  }
  return null;
}

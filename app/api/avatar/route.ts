import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { getAuthUser } from "@/lib/data/me";
import { createAdminClient } from "@/lib/supabase/admin";
import { createRateLimiter } from "@/lib/rate-limit";
import { hasExif, sniffMime } from "@/lib/files/inspect";
import { AVATAR_BUCKET, AVATAR_EXT, AVATAR_MIMES, MAX_AVATAR_BYTES, avatarPublicUrl, avatarSizeOk, imageSize, type AvatarMime } from "@/lib/avatar/rules";
import { removeOldUpload, writeAvatar } from "@/lib/avatar/server";

// 10 bildes 10 minūtēs cilvēkam (katrā servera instancē atsevišķi, kā failiem un GIF).
const allowUpload = createRateLimiter(10, 10 * 60_000);

// Nolasa ķermeni līdz limitam. Bez Content-Length (chunked) arī neielasa vairāk par 2 MB.
async function readLimited(request: NextRequest, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const reader = request.body?.getReader();
  if (!reader) return new Uint8Array();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  chunks.reduce((offset, c) => (out.set(c, offset), offset + c.length), 0);
  return out;
}

const fail = (error: string, status: number) => NextResponse.json({ ok: false, error }, { status });
const BAD_TYPE = "Bildes formāts neder. Apgriez un saglabā to vēlreiz.";

// Profila bilde (BACKLOG punkts 6). Pārlūks jau apgrieza un pārkodēja bildi uz 512 x 512 bez EXIF.
// Serveris pārbauda vēlreiz pēc baitiem: tips, izmērs, kvadrāts, bez metadatiem. Tad ieraksta ar service role.
export async function POST(request: NextRequest) {
  // Tikai no pašas lapas. Pārlūks sūta Origin katram POST.
  if (request.headers.get("origin") !== request.nextUrl.origin) return fail("Nepareizs pieprasījums. Pārlādē lapu un pamēģini vēlreiz.", 403);
  // Servisa atslēgas ceļš: lietotāju pārbauda Auth serveris (getAuthUser), ne tikai JWT paraksts (punkts 34).
  const user = await getAuthUser();
  if (!user) return fail("Vispirms ienāc.", 401);
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > MAX_AVATAR_BYTES) return fail("Bilde ir lielāka par 2 MB. Izvēlies mazāku.", 413);
  if (!allowUpload(user.id)) return fail("Pārāk daudz bilžu. Pagaidi 10 minūtes.", 429);

  const bytes = await readLimited(request, MAX_AVATAR_BYTES);
  if (!bytes || bytes.length === 0) return fail("Bilde ir tukša vai lielāka par 2 MB. Izvēlies citu.", 413);
  const sniffed = sniffMime(bytes, "");
  if (!sniffed || !(AVATAR_MIMES as readonly string[]).includes(sniffed)) return fail(BAD_TYPE, 415);
  const mime = sniffed as AvatarMime;
  if (hasExif(bytes, mime)) return fail("Bildē palika atrašanās vietas dati. Pamēģini vēlreiz.", 422);
  if (!avatarSizeOk(imageSize(bytes, mime))) return fail("Bildei jābūt kvadrātam no 64 līdz 1024 px. Apgriez to vēlreiz.", 422);

  const path = `${user.id}/${randomUUID()}.${AVATAR_EXT[mime]}`;
  const { error } = await createAdminClient()
    .storage.from(AVATAR_BUCKET)
    .upload(path, new Blob([bytes], { type: mime }), { contentType: mime, upsert: false, cacheControl: "3600" });
  if (error) {
    console.error("avatar upload", error.message);
    return fail("Bildi neizdevās augšupielādēt. Pamēģini vēlreiz.", 502);
  }

  const url = avatarPublicUrl(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "", path);
  try {
    await writeAvatar(user.id, url);
  } catch (err) {
    console.error("avatar save", err instanceof Error ? err.message : "nezināma kļūda");
    await removeOldUpload(user.id, url);
    return fail("Bildi neizdevās saglabāt. Pamēģini vēlreiz.", 500);
  }
  return NextResponse.json({ ok: true, data: { url } });
}

// Profila bildes noteikumi pārlūkam un serverim (BACKLOG punkts 6). Bez DOM un bez Node API, testējams ar node:test.

export const AVATAR_BUCKET = "avatars";
// Saglabātā bilde. Oriģināls var būt lielāks (telefona foto), pārlūks to apgriež un saspiež līdz 512 x 512.
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
export const MAX_SOURCE_BYTES = 15 * 1024 * 1024;
export const AVATAR_SIDE = 512;
export const MAX_ZOOM = 4;
// Serveris pieņem tikai kvadrātu šajās robežās. Liela izmēra "bumba" (20000 x 20000 PNG 2 MB failā) netiek cauri.
export const MIN_AVATAR_SIDE = 64;
export const MAX_AVATAR_SIDE = 1024;

export const AVATAR_MIMES = ["image/webp", "image/jpeg", "image/png"] as const;
export type AvatarMime = (typeof AVATAR_MIMES)[number];
export const AVATAR_EXT: Record<AvatarMime, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" };

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const AVATAR_PATH = new RegExp(`^(${UUID})/${UUID}\\.(webp|jpg|png)$`);
// Tas pats šablons, ko pieņem datubāzes CHECK profiles_avatar_url_https (migrācija v15).
const STICKER_AVATAR = /^\/stickers\/[a-z0-9][a-z0-9_-]{0,63}\.svg$/;

export const isStickerAvatar = (src: string | null | undefined): boolean => Boolean(src && STICKER_AVATAR.test(src));

export function avatarPublicUrl(supabaseUrl: string, path: string): string {
  return `${new URL(supabaseUrl).origin}/storage/v1/object/public/${AVATAR_BUCKET}/${path}`;
}

// Vecās bildes ceļš spainī, ja avatar_url ir šī lietotāja augšupielāde. Discord vai uzlīmes avatāram null.
export function ownAvatarPath(supabaseUrl: string, avatarUrl: string | null, userId: string): string | null {
  if (!avatarUrl) return null;
  const prefix = avatarPublicUrl(supabaseUrl, "");
  if (!avatarUrl.startsWith(prefix)) return null;
  const path = avatarUrl.slice(prefix.length);
  const m = AVATAR_PATH.exec(path);
  return m && m[1] === userId ? path : null;
}

// Apgriešana: kvadrātveida logs ar malu `view` pikseļos. Attēls vienmēr pārklāj visu logu.
// x un y ir attēla augšējā kreisā stūra vieta loga koordinātēs (0 vai mazāk).
export interface Crop {
  zoom: number;
  x: number;
  y: number;
}

export const baseScale = (w: number, h: number, view: number): number => view / Math.min(w, h);

export function clampCrop(c: Crop, w: number, h: number, view: number): Crop {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, c.zoom));
  const s = baseScale(w, h, view) * zoom;
  const clamp = (v: number, size: number) => Math.min(0, Math.max(view - size * s, v));
  return { zoom, x: clamp(c.x, w), y: clamp(c.y, h) };
}

// Sākumā attēls centrā, bez tuvinājuma.
export function centerCrop(w: number, h: number, view: number): Crop {
  const s = baseScale(w, h, view);
  return { zoom: 1, x: (view - w * s) / 2, y: (view - h * s) / 2 };
}

// Tuvinot loga centrs paliek uz tā paša attēla punkta.
export function zoomCrop(c: Crop, nextZoom: number, w: number, h: number, view: number): Crop {
  const before = baseScale(w, h, view) * c.zoom;
  const zoom = Math.min(MAX_ZOOM, Math.max(1, nextZoom));
  const after = baseScale(w, h, view) * zoom;
  const mid = view / 2;
  return clampCrop({ zoom, x: mid - (mid - c.x) * (after / before), y: mid - (mid - c.y) * (after / before) }, w, h, view);
}

// Kura attēla daļa (oriģināla pikseļos) nonāk saglabātajā bildē.
export function sourceRect(c: Crop, w: number, h: number, view: number): { sx: number; sy: number; size: number } {
  const s = baseScale(w, h, view) * c.zoom;
  const size = Math.min(w, h, view / s);
  const sx = Math.min(w - size, Math.max(0, -c.x / s));
  const sy = Math.min(h - size, Math.max(0, -c.y / s));
  return { sx, sy, size };
}

// Attēla izmērs no galvenes baitiem, bez dekodēšanas. null, ja galvene nav atpazīta.
export function imageSize(bytes: Uint8Array, mime: AvatarMime): { width: number; height: number } | null {
  if (mime === "image/png") return pngSize(bytes);
  if (mime === "image/jpeg") return jpegSize(bytes);
  return webpSize(bytes);
}

const u16be = (b: Uint8Array, i: number) => (b[i] << 8) | b[i + 1];
const u16le = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8);
const u24le = (b: Uint8Array, i: number) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
const u32be = (b: Uint8Array, i: number) => ((b[i] << 24) >>> 0) + (b[i + 1] << 16) + (b[i + 2] << 8) + b[i + 3];
const tag = (b: Uint8Array, i: number) => String.fromCharCode(b[i], b[i + 1], b[i + 2], b[i + 3]);

function pngSize(b: Uint8Array) {
  if (b.length < 24 || tag(b, 12) !== "IHDR") return null;
  return { width: u32be(b, 16), height: u32be(b, 20) };
}

// SOF0 līdz SOF15, izņemot DHT (C4), JPG (C8) un DAC (CC).
function jpegSize(b: Uint8Array) {
  let i = 2;
  while (i + 9 <= b.length) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { width: u16be(b, i + 7), height: u16be(b, i + 5) };
    }
    if (marker === 0xda || marker === 0xd9) return null;
    const len = u16be(b, i + 2);
    if (len < 2) return null;
    i += 2 + len;
  }
  return null;
}

function webpSize(b: Uint8Array) {
  if (b.length < 30) return null;
  const chunk = tag(b, 12);
  if (chunk === "VP8 " && b[23] === 0x9d && b[24] === 0x01 && b[25] === 0x2a) {
    return { width: u16le(b, 26) & 0x3fff, height: u16le(b, 28) & 0x3fff };
  }
  if (chunk === "VP8L" && b[20] === 0x2f) {
    const bits = (b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24)) >>> 0;
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
  }
  if (chunk === "VP8X") return { width: u24le(b, 24) + 1, height: u24le(b, 27) + 1 };
  return null;
}

export function avatarSizeOk(size: { width: number; height: number } | null): boolean {
  return Boolean(size && size.width === size.height && size.width >= MIN_AVATAR_SIDE && size.width <= MAX_AVATAR_SIDE);
}

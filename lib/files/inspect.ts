// Failu kopīgie noteikumi pārlūkam un serverim (BACKLOG punkts 5). Bez DOM un bez Node API, tāpēc testējams ar node:test.
// Serveris faila tipu nosaka pēc pirmajiem baitiem, ne pēc pārlūka sūtītā Content-Type vai paplašinājuma.

export const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const ATTACHMENT_BUCKET = "attachments";

export const MIME_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
  "application/zip",
  "application/json",
  // Video un audio (BACKLOG punkts 27): skatītājs tos atskaņo. Pārlūks tos neparkodē, serveris pārbauda pēc baitiem.
  "video/mp4",
  "video/webm",
  "audio/mpeg",
  "audio/ogg",
  "audio/wav",
] as const;
export type AttachmentMime = (typeof MIME_TYPES)[number];

export const EXTENSION: Record<AttachmentMime, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/gif": "gif",
  "application/pdf": "pdf",
  "text/plain": "txt",
  "application/zip": "zip",
  "application/json": "json",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "audio/mpeg": "mp3",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
};

// Teksta faili ar koda paplašinājumu: glabājas kā text/plain, nosaukums paliek (main.py, index.html).
// HTML netiek pasniegts kā lapa: Storage to atdod kā text/plain, un saite ir lejupielāde.
export const TEXT_EXTENSIONS = [
  "txt", "md", "py", "js", "ts", "tsx", "jsx", "html", "css", "sql", "c", "h", "cpp", "hpp", "java", "cs", "php",
  "rb", "go", "rs", "sh", "yml", "yaml", "toml", "csv", "xml", "ino", "lua", "kt", "swift",
] as const;

export const ACCEPT_ATTRIBUTE = [
  "image/png", "image/jpeg", "image/webp", "image/gif", ".pdf", ".zip", ".json",
  ".mp4", ".webm", ".mp3", ".ogg", ".wav",
  ...TEXT_EXTENSIONS.map((e) => `.${e}`),
].join(",");

export const FILE_TYPE_ERROR = "Šādu failu te nevar pievienot. Der PNG, JPG, GIF un WebP attēli, video, audio, PDF, ZIP, teksta un koda faili.";

export const isImageMime = (mime: string): boolean => mime.startsWith("image/");
export const isMediaMime = (mime: string): boolean => mime.startsWith("video/") || mime.startsWith("audio/");

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
}

const startsWith = (bytes: Uint8Array, sig: readonly number[], offset = 0): boolean =>
  bytes.length >= offset + sig.length && sig.every((b, i) => bytes[offset + i] === b);

const ascii = (bytes: Uint8Array, from: number, to: number): string => String.fromCharCode(...bytes.subarray(from, to));

// Teksts: derīgs UTF-8 bez nulles baitiem.
function isUtf8Text(bytes: Uint8Array): boolean {
  if (bytes.includes(0)) return false;
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

// Tips pēc satura. null nozīmē: tāds fails nav atļauts.
export function sniffMime(bytes: Uint8Array, fileName: string): AttachmentMime | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x47, 0x49, 0x46, 0x38])) return "image/gif";
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WEBP") return "image/webp";
  if (ascii(bytes, 0, 5) === "%PDF-") return "application/pdf";
  if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04]) || startsWith(bytes, [0x50, 0x4b, 0x05, 0x06])) return "application/zip";
  const media = sniffMedia(bytes);
  if (media) return media;
  if (bytes.length === 0 || !isUtf8Text(bytes)) return null;
  const ext = extensionOf(fileName);
  if (ext === "json") return "application/json";
  return (TEXT_EXTENSIONS as readonly string[]).includes(ext) ? "text/plain" : null;
}

// Video un audio pēc konteinera galvas. MP3 bez ID3 sākas ar kadra sinhronizāciju: 11 vieninieku biti.
function sniffMedia(bytes: Uint8Array): AttachmentMime | null {
  if (ascii(bytes, 4, 8) === "ftyp") return "video/mp4";
  if (startsWith(bytes, [0x1a, 0x45, 0xdf, 0xa3])) return "video/webm";
  if (ascii(bytes, 0, 4) === "OggS") return "audio/ogg";
  if (ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 12) === "WAVE") return "audio/wav";
  if (ascii(bytes, 0, 3) === "ID3") return "audio/mpeg";
  if (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return "audio/mpeg";
  return null;
}

// Vai attēlā ir EXIF vai cits metadatu bloks (tur var būt atrašanās vieta).
// Pārlūks attēlus pārkodē bez tā, serveris pārbauda vēlreiz un atsaka.
// Atļauto bloku saraksts (cikls 17, drosibas-audits): viss pārējais ir metadati vai animācija. Pārlūka canvas
// raksta tikai atļautos blokus, tāpēc pārkodēts attēls vienmēr iziet cauri.
const PNG_ALLOWED = ["IHDR", "PLTE", "IDAT", "IEND", "tRNS", "gAMA", "cHRM", "sRGB", "iCCP", "pHYs", "sBIT", "bKGD"];
const WEBP_ALLOWED = ["VP8 ", "VP8L", "VP8X", "ALPH", "ICCP"];
// JPEG: APP0 (JFIF), APP2 (ICC krāsu profils), APP14 (Adobe krāsu telpa). APP1 (EXIF, XMP), APP13 (IPTC ar pilsētu) un COM nē.
const JPEG_ALLOWED_APP = [0xe0, 0xe2, 0xee];

export function hasExif(bytes: Uint8Array, mime: AttachmentMime): boolean {
  if (mime === "image/jpeg") return jpegHasExif(bytes);
  if (mime === "image/png") return pngHasOtherChunk(bytes, PNG_ALLOWED);
  if (mime === "image/webp") return webpHasOtherChunk(bytes, WEBP_ALLOWED);
  return false;
}

function jpegHasExif(bytes: Uint8Array): boolean {
  let i = 2;
  while (i + 4 <= bytes.length) {
    if (bytes[i] !== 0xff) return false;
    const marker = bytes[i + 1];
    // Sākas attēla dati (SOS) vai beigas (EOI): metadatu vairs nebūs.
    if (marker === 0xda || marker === 0xd9) return false;
    const len = (bytes[i + 2] << 8) | bytes[i + 3];
    const isApp = marker >= 0xe0 && marker <= 0xef;
    if ((isApp && !JPEG_ALLOWED_APP.includes(marker)) || marker === 0xfe) return true;
    if (len < 2) return false;
    i += 2 + len;
  }
  return false;
}

function pngHasOtherChunk(bytes: Uint8Array, allowed: readonly string[]): boolean {
  let i = 8;
  while (i + 8 <= bytes.length) {
    const len = ((bytes[i] << 24) >>> 0) + (bytes[i + 1] << 16) + (bytes[i + 2] << 8) + bytes[i + 3];
    const type = ascii(bytes, i + 4, i + 8);
    if (!allowed.includes(type)) return true;
    if (type === "IEND") return false;
    i += 12 + len;
  }
  return false;
}

function webpHasOtherChunk(bytes: Uint8Array, allowed: readonly string[]): boolean {
  let i = 12;
  while (i + 8 <= bytes.length) {
    const type = ascii(bytes, i, i + 4);
    const len = (bytes[i + 4] | (bytes[i + 5] << 8) | (bytes[i + 6] << 16) | (bytes[i + 7] << 24)) >>> 0;
    if (!allowed.includes(type)) return true;
    i += 8 + len + (len % 2);
  }
  return false;
}

// Faila nosaukums rādīšanai: bez ceļa, vadības zīmēm un bīstamām zīmēm, līdz 120 zīmēm, paplašinājums paliek.
export function cleanFileName(name: string): string {
  const base = name.split(/[/\\]/).pop() ?? "";
  // Virziena zīmes (U+202E u.c.) var noslēpt īsto paplašinājumu: "attels\u202Egnp.exe" izskatās pēc "attelsexe.png".
  const safe = base
    .replace(/[<>:"|?*\u0000-\u001f\u007f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!safe || safe === "." || safe === "..") return "fails";
  if (safe.length <= 120) return safe;
  const ext = extensionOf(safe);
  const keep = ext && ext.length <= 10 ? `.${ext}` : "";
  return safe.slice(0, 120 - keep.length) + keep;
}

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
export const ATTACHMENT_PATH = new RegExp(`^(${UUID})/(${UUID})/(${UUID})\\.([a-z0-9]{1,5})$`);

export function parseAttachmentPath(path: string): { clubId: string; userId: string; ext: string } | null {
  const m = ATTACHMENT_PATH.exec(path);
  return m ? { clubId: m[1], userId: m[2], ext: m[4] } : null;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

// Attēls ziņā: ne platāks par 360 px un ne augstāks par 320 px, proporcijas saglabājas.
export function imageBox(width: number, height: number, maxW = 360, maxH = 320): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: maxW, height: Math.round(maxW * 0.75) };
  const scale = Math.min(1, maxW / width, maxH / height);
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

// Bināram failam (attēls, PDF, ZIP, JSON) paplašinājums vienmēr atbilst saturam: "setup.bat", kas sākas ar %PDF-,
// lejupielādējas kā "setup.pdf". Teksta failiem nosaukums paliek (main.py), jo tie vienmēr ir text/plain.
export function nameForMime(name: string, mime: AttachmentMime): string {
  if (mime === "text/plain") return name;
  const want = EXTENSION[mime];
  const ext = extensionOf(name);
  if (ext === want || (want === "jpg" && ext === "jpeg")) return name;
  const base = ext ? name.slice(0, name.length - ext.length - 1) : name;
  return `${base.slice(0, 120 - want.length - 1) || "fails"}.${want}`;
}

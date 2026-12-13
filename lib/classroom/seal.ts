// Google tokenu šifrēšana pirms glabāšanas classroom_tokens (BACKLOG K, Nakts 3 cikls 3).
// AES-256-GCM ar nejaušu 12 baitu IV. Lauks un lietotāja ID ir papildu dati (AAD): vērtība neatveras
// citā rindā un access ar refresh nevar samainīt vietām. Atvēršana mēģina vairākas atslēgas (rotācija). Formāts: "v1:" + base64url(IV | tags | šifrteksts).
// Bez servera importiem, lai vienību testi to var palaist tieši.
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const VERSION = "v1:";
const ALGORITHM = "aes-256-gcm";
const KEY_BYTES = 32;
const IV_BYTES = 12;
const TAG_BYTES = 16;

export type TokenField = "access" | "refresh";

const aad = (userId: string, field: TokenField) => Buffer.from(`${field}:${userId}`, "utf8");

export const isSealed = (value: string) => value.startsWith(VERSION);

// CLASSROOM_TOKEN_KEY: 32 baiti base64. Cits garums vai teksts ir null.
export function parseSealKey(raw: string): Buffer | null {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(raw)) return null;
  const key = Buffer.from(raw, "base64");
  return key.length === KEY_BYTES ? key : null;
}

export function sealToken(token: string, key: Buffer, userId: string, field: TokenField): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);
  cipher.setAAD(aad(userId, field));
  const body = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return VERSION + Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

function openWithKey(raw: Buffer, key: Buffer, label: Buffer): string | null {
  try {
    const decipher = createDecipheriv(ALGORITHM, key, raw.subarray(0, IV_BYTES), { authTagLength: TAG_BYTES });
    decipher.setAAD(label);
    decipher.setAuthTag(raw.subarray(IV_BYTES, IV_BYTES + TAG_BYTES));
    return Buffer.concat([decipher.update(raw.subarray(IV_BYTES + TAG_BYTES)), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

// Null, ja vērtība nav šifrēta, ir mainīta, pieder citam laukam vai lietotājam, vai neder neviena atslēga.
// `keys`: pašreizējā atslēga pirmā, tad vecā (CLASSROOM_TOKEN_KEY_OLD) rotācijas laikā.
export function openToken(sealed: string, keys: readonly Buffer[], userId: string, field: TokenField): string | null {
  if (!isSealed(sealed)) return null;
  const raw = Buffer.from(sealed.slice(VERSION.length), "base64url");
  if (raw.length <= IV_BYTES + TAG_BYTES) return null;
  const label = aad(userId, field);
  for (const key of keys) {
    const plain = openWithKey(raw, key, label);
    if (plain !== null) return plain;
  }
  return null;
}

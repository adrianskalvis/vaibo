// Teksta noteikumi servera darbībām. Tie paši kā datubāzē: vaibo_text_ok un vaibo_https_url_ok (migrācija v13).
// Datubāze ir pēdējā robeža (tiešs PostgREST pieprasījums). Šeit tie paši noteikumi dod lietotājam saprotamu kļūdu.
import { z } from "zod";

// C0 un C1 vadības simboli (izņemot tab un rindas beigas), DEL, bidi vadība, U+200B, U+2060, U+FEFF.
const FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u061C\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/;
// Vienas rindas laukos aizliegtas arī rindas beigas un tab.
const LINE_BREAK = /[\t\n\r\u2028\u2029]/;
// Neredzamās zīmes malās. Teksts tikai no tām neskaitās (piem. U+3164 "tukšais" hangul burts).
const BLANK = "\\t\\n\\r \\u00A0\\u00AD\\u034F\\u115F\\u1160\\u180E\\u2000-\\u200A\\u200C\\u200D\\u2028\\u2029\\u202F\\u205F\\u2800\\u3000\\u3164\\uFFA0";
const BLANK_EDGES = new RegExp(`^[${BLANK}]+|[${BLANK}]+$`, "g");
const HTTPS_URL = /^https:\/\/[^\s<>"'`\\]+$/;

export const FORBIDDEN_CHARS_MESSAGE = "Tekstā ir neredzamas vadības zīmes. Izdzēs tās un mēģini vēlreiz.";

// Garums kā PostgreSQL char_length: Unicode zīmes, ne UTF-16 vienības.
export function charLength(value: string): number {
  return [...value].length;
}

export function hasForbiddenChars(value: string, multiline = false): boolean {
  return FORBIDDEN.test(value) || (!multiline && LINE_BREAK.test(value));
}

export function visibleLength(value: string): number {
  return charLength(value.replace(BLANK_EDGES, ""));
}

export function textOk(value: string, min: number, max: number, multiline = false): boolean {
  return charLength(value) <= max && !hasForbiddenChars(value, multiline) && visibleLength(value) >= min;
}

export function httpsUrlOk(value: string, max: number): boolean {
  return HTTPS_URL.test(value) && textOk(value, 0, max);
}

type TextRule = {
  min?: number;
  max: number;
  multiline?: boolean;
  minMessage?: string;
  maxMessage?: string;
};

// z.string().trim() ar datubāzes noteikumiem. min skaita redzamās zīmes, kā vaibo_text_ok.
export function safeText({ min = 0, max, multiline = false, minMessage, maxMessage }: TextRule) {
  return z
    .string()
    .trim()
    .max(max, maxMessage)
    .refine((v) => !hasForbiddenChars(v, multiline), FORBIDDEN_CHARS_MESSAGE)
    .refine((v) => visibleLength(v) >= min, minMessage ?? `Vajag vismaz ${min} zīmes.`);
}

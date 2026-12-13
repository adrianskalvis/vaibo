// Failu skatītāja noteikumi (BACKLOG punkts 27). Bez DOM, tāpēc testējams ar node:test.
// Veids nāk no servera noteiktā tipa (mime_type pēc baitiem) un nosaukuma paplašinājuma teksta failiem.
import { extensionOf, isImageMime } from "@/lib/files/inspect";

export type PreviewKind = "image" | "pdf" | "markdown" | "code" | "video" | "audio" | "none";

// Teksts virs šī izmēra netiek iekrāsots: highlight.js uz 1 MB faila bremzē lapu vairākas sekundes.
export const HIGHLIGHT_MAX_CHARS = 200_000;
// Skatītājā rāda ne vairāk par šo. Garākam failam beigās ir piezīme un "Lejupielādēt".
export const TEXT_MAX_CHARS = 1_000_000;

const MARKDOWN_EXTENSIONS = ["md", "markdown"];

export function previewKind(mime: string, fileName: string): PreviewKind {
  if (isImageMime(mime)) return "image";
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (mime === "application/json") return "code";
  if (mime !== "text/plain") return "none";
  return MARKDOWN_EXTENSIONS.includes(extensionOf(fileName)) ? "markdown" : "code";
}

// highlight.js valoda pēc paplašinājuma (tikai lib/code/highlight.ts reģistrētās).
// "text": bez krāsām un bez minēšanas, lai .rb vai .yml neiekrāsojas kā cita valoda.
export const PLAIN_TEXT = "text";
const LANGUAGE: Readonly<Record<string, string>> = {
  py: "python",
  js: "javascript",
  jsx: "javascript",
  ts: "typescript",
  tsx: "typescript",
  html: "xml",
  xml: "xml",
  css: "css",
  sql: "sql",
  c: "c",
  h: "c",
  cpp: "cpp",
  hpp: "cpp",
  ino: "cpp",
  java: "java",
  cs: "csharp",
  php: "php",
  sh: "bash",
  json: "json",
};

export function languageFor(fileName: string, length = 0): string {
  if (length > HIGHLIGHT_MAX_CHARS) return PLAIN_TEXT;
  return LANGUAGE[extensionOf(fileName)] ?? PLAIN_TEXT;
}

// Lejupielādes saite no skatīšanās saites. Supabase paraksta tikai ceļu, parametrs `download` stāv ārpus paraksta,
// tāpēc to var pielikt pārlūkā (storage-js createSignedUrl dara to pašu).
export function downloadUrl(url: string, fileName: string): string {
  const u = new URL(url);
  u.searchParams.set("download", fileName);
  return u.toString();
}

// Saites Markdown failā: tikai https un mailto (drosibas-audits: http ļautu pārtvert saturu ceļā). Pārējās (javascript:, data:, relatīvas) kļūst par tekstu.
export function safeMarkdownHref(href: string | undefined): string | null {
  if (!href) return null;
  try {
    const u = new URL(href);
    return ["https:", "mailto:"].includes(u.protocol) ? u.toString() : null;
  } catch {
    return null;
  }
}

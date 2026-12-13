// Čata koda bloka poga "Palaist" (BACKLOG 31) nodod kodu Compilo lapai caur sessionStorage,
// jo kods var būt garš un adresē tam nav vietas. Ieraksts tiek izdzēsts uzreiz pēc nolasīšanas.
import { findLanguage, MAX_CODE_CHARS, type LanguageId } from "@/lib/compilo/languages";

export const HANDOFF_KEY = "compilo:handoff";

export type Handoff = { language: LanguageId; code: string };

export function writeHandoff(handoff: Handoff): void {
  try {
    sessionStorage.setItem(HANDOFF_KEY, JSON.stringify(handoff));
  } catch {
    // Bez sessionStorage Compilo atveras ar sākuma piemēru.
  }
}

export function parseHandoff(raw: string | null): Handoff | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Handoff>;
    const lang = findLanguage(value.language);
    if (!lang || typeof value.code !== "string" || value.code.length > MAX_CODE_CHARS) return null;
    return { language: lang.id, code: value.code };
  } catch {
    return null;
  }
}

export function readHandoff(): Handoff | null {
  try {
    const raw = sessionStorage.getItem(HANDOFF_KEY);
    sessionStorage.removeItem(HANDOFF_KEY);
    return parseHandoff(raw);
  } catch {
    return null;
  }
}

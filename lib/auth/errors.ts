// Ienākšanas kļūdu iemesli un teksti lapai /ienakt/kluda.
// Supabase un nodrošinātāja kļūdas tekstu lietotājam nerāda: tikai iemeslu no šī saraksta.
import type { OAuthProvider } from "@/lib/auth/providers";

export const SIGN_IN_ERRORS = ["atcelts", "izslegts", "sakums", "kods", "sesija", "nodrosinatajs", "cits"] as const;
export type SignInError = (typeof SIGN_IN_ERRORS)[number];

export const PROVIDER_NAMES: Record<OAuthProvider, string> = {
  discord: "Discord",
  github: "GitHub",
  google: "Google",
};

// Supabase callback `error` parametrs: lietotājs nospieda "Atcelt" pie nodrošinātāja.
const CANCEL_CODES = new Set(["access_denied"]);

export function reasonFromCallbackError(error: string): SignInError {
  return CANCEL_CODES.has(error) ? "atcelts" : "cits";
}

export function parseReason(value: unknown): SignInError {
  return SIGN_IN_ERRORS.find((r) => r === value) ?? "cits";
}

export function errorText(reason: SignInError, provider: string | null): string {
  switch (reason) {
    case "atcelts":
      return provider
        ? `Tu atcēli ienākšanu ${provider} logā. Ja pārdomāji, spied ${provider} pogu vēlreiz.`
        : "Tu atcēli ienākšanu. Ja pārdomāji, spied pogu vēlreiz.";
    case "izslegts":
      return provider
        ? `Ienākšana ar ${provider} vēl nav ieslēgta. Izvēlies citu pogu.`
        : "Šī ienākšana vēl nav ieslēgta. Izvēlies citu pogu.";
    case "sakums":
      return "Neizdevās atvērt ienākšanas logu. Pamēģini vēlreiz pēc minūtes.";
    case "kods":
    case "sesija":
      return "Ienākšana pārtrūka pusceļā. Sāc no jauna un pabeidz tajā pašā pārlūkā.";
    case "nodrosinatajs":
      return "Tādas ienākšanas pogas nav. Izvēlies Discord, GitHub vai Google.";
    case "cits":
      return "Kaut kas nogāja greizi. Pamēģini vēlreiz pēc minūtes.";
  }
}

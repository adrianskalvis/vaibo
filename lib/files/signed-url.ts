// Parakstīto failu saišu derīgums (drosibas-audits, nakts 3 cikls 5: 6 h saite strādāja arī bez konta).
// Bez DOM un bez Node API, tāpēc der serverim, pārlūkam un node:test.

// Saite derīga 15 minūtes. Atvērtā čatā skatītājs un pogas saiti pārparaksta, kad tā noveco.
export const SIGNED_TTL_S = 15 * 60;

// Saiti atjauno minūti pirms beigām, lai tā nebeidzas, kamēr pārlūks vēl lādē failu.
const REFRESH_MARGIN_MS = 60_000;

function decodeBase64Url(part: string): string {
  const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
  return atob(b64.padEnd(Math.ceil(b64.length / 4) * 4, "="));
}

// Beigu laiks milisekundēs no Supabase `token` parametra (JWT lauks `exp`). Parakstu te nepārbauda: to dara Storage.
export function signedUrlExpiry(url: string): number | null {
  try {
    const token = new URL(url).searchParams.get("token");
    const payload = token?.split(".")[1];
    if (!payload) return null;
    const exp = (JSON.parse(decodeBase64Url(payload)) as { exp?: unknown }).exp;
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

// Saite bez nolasāma derīguma skaitās novecojusi: labāk vienu reizi pārparakstīt nekā rādīt salauztu failu.
export function isStale(url: string | null, now: number): boolean {
  if (!url) return true;
  const expiry = signedUrlExpiry(url);
  return expiry === null || now >= expiry - REFRESH_MARGIN_MS;
}

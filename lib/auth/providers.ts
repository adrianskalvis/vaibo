// Kuri OAuth nodrošinātāji Supabase ir ieslēgti. Avots: GET {SUPABASE_URL}/auth/v1/settings, lauks `external`.
// Izslēgts nodrošinātājs Supabase atbild ar JSON kļūdu, tāpēc tā pogu nerāda kā spiežamu.
import "server-only";
import { z } from "zod";
import { serverEnv } from "@/lib/env";

export const OAUTH_PROVIDERS = ["discord", "github", "google"] as const;
export type OAuthProvider = (typeof OAUTH_PROVIDERS)[number];

// Sīkdatne ar nodrošinātāju, ko lietotājs izvēlējās. Kļūdas lapa to nosauc vārdā.
export const PROVIDER_COOKIE = "vaibo_oauth";
export const PROVIDER_COOKIE_MAX_AGE_S = 600;

export function isOAuthProvider(value: unknown): value is OAuthProvider {
  return OAUTH_PROVIDERS.some((p) => p === value);
}

const SETTINGS_TTL_S = 60;
const SETTINGS_TIMEOUT_MS = 3_000;

const settingsSchema = z.object({
  external: z.record(z.string(), z.boolean()),
});

export type ProviderStatus = {
  enabled: ReadonlySet<OAuthProvider>;
  // false, ja iestatījumus neizdevās nolasīt: tad visas pogas ir "drīz" un lapa to pasaka.
  reachable: boolean;
};

export function parseEnabledProviders(body: unknown): ReadonlySet<OAuthProvider> {
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) return new Set();
  return new Set(OAUTH_PROVIDERS.filter((p) => parsed.data.external[p] === true));
}

export async function getProviderStatus(): Promise<ProviderStatus> {
  try {
    const res = await fetch(`${serverEnv.supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: serverEnv.supabaseAnonKey },
      next: { revalidate: SETTINGS_TTL_S },
      signal: AbortSignal.timeout(SETTINGS_TIMEOUT_MS),
    });
    if (!res.ok) {
      console.error("auth settings", res.status);
      return { enabled: new Set(), reachable: false };
    }
    return { enabled: parseEnabledProviders(await res.json()), reachable: true };
  } catch (err) {
    console.error("auth settings", err instanceof Error ? err.message : "unknown");
    return { enabled: new Set(), reachable: false };
  }
}

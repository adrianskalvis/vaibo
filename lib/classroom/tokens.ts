// Google Classroom piekļuves glabāšana (BACKLOG punkts 13, migrācija v22).
// Tabulu classroom_tokens lasa un raksta tikai servisa atslēga. Tokenu teksts nekad nenonāk žurnālā.
// Atjaunošana: https://developers.google.com/identity/protocols/oauth2/web-server#offline
import "server-only";
import { serverEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";
import { isClassroomMock, MOCK_ACCESS_TOKEN } from "./fixtures";
import { parseOAuthErrorCode, parseTokenResponse } from "./parse";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const TIMEOUT_MS = 10_000;
const REFRESH_MARGIN_MS = 60_000;
const MAX_EXPIRES_IN_S = 86_400;
const LOG = "classroom tokens";

type Expiry = { expires_in: number } | { expires_at: string | number | Date };

export type TokenInput = {
  access_token: string;
  refresh_token?: string | null;
  scope?: string | null;
} & Expiry;

interface TokenRow {
  access_token: string;
  refresh_token: string | null;
  expires_at: string;
}

function expiresAtIso(input: Expiry): string | null {
  if ("expires_in" in input) {
    const seconds = input.expires_in;
    if (!Number.isFinite(seconds) || seconds <= 0) return null;
    return new Date(Date.now() + Math.min(seconds, MAX_EXPIRES_IN_S) * 1000).toISOString();
  }
  const at = new Date(input.expires_at);
  return Number.isNaN(at.getTime()) ? null : at.toISOString();
}

// Saglabā Google piekļuvi pēc linkIdentity (session.provider_token, session.provider_refresh_token).
// Ja Google refresh_token neatsūta, paliek iepriekšējais: upsert maina tikai padotās kolonnas.
export async function saveTokens(userId: string, input: TokenInput): Promise<boolean> {
  const expiresAt = expiresAtIso(input);
  if (!input.access_token || !expiresAt) {
    console.error(LOG, "save: nepilnīgi dati");
    return false;
  }
  const row = {
    user_id: userId,
    access_token: input.access_token,
    expires_at: expiresAt,
    updated_at: new Date().toISOString(),
    ...(input.refresh_token ? { refresh_token: input.refresh_token } : {}),
    ...(input.scope ? { scope: input.scope } : {}),
  };
  const { error } = await createAdminClient().from("classroom_tokens").upsert(row, { onConflict: "user_id" });
  if (error) {
    console.error(LOG, "save", error.message);
    return false;
  }
  return true;
}

async function requestRefresh(refreshToken: string): Promise<ReturnType<typeof parseTokenResponse>> {
  if (!serverEnv.googleClientId || !serverEnv.googleClientSecret) {
    console.error(LOG, "refresh: GOOGLE_CLIENT_ID vai GOOGLE_CLIENT_SECRET nav iestatīts");
    return null;
  }
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    client_id: serverEnv.googleClientId,
    client_secret: serverEnv.googleClientSecret,
  });
  try {
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
      body,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const json: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      // invalid_grant: lietotājs atsauca piekļuvi vai testa režīma refresh_token beidzās.
      console.error(LOG, `refresh HTTP ${res.status}`, parseOAuthErrorCode(json));
      return null;
    }
    const parsed = parseTokenResponse(json);
    if (!parsed) console.error(LOG, "refresh: negaidīta atbilde");
    return parsed;
  } catch (err) {
    console.error(LOG, "refresh", err instanceof Error ? err.name : "nezināma kļūda");
    return null;
  }
}

// Derīga piekļuve Classroom API vai null. Atjauno, ja līdz beigām palikušas mazāk nekā 60 s.
export async function getAccessToken(userId: string): Promise<string | null> {
  if (isClassroomMock()) return MOCK_ACCESS_TOKEN;
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("classroom_tokens")
    .select("access_token, refresh_token, expires_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    console.error(LOG, "select", error.message);
    return null;
  }
  const row = data as TokenRow | null;
  if (!row) return null;
  if (new Date(row.expires_at).getTime() - Date.now() > REFRESH_MARGIN_MS) return row.access_token;
  if (!row.refresh_token) return null;

  const fresh = await requestRefresh(row.refresh_token);
  if (!fresh) return null;
  // Ja saglabāšana neizdodas (saveTokens to ieraksta žurnālā), jaunā piekļuve der šim izsaukumam, nākamais atjaunos vēlreiz.
  await saveTokens(userId, fresh);
  return fresh.access_token;
}

const REVOKE_URL = "https://oauth2.googleapis.com/revoke";

// Atsauc Google piekļuvi un izdzēš rindu. Atsaukšana ar refresh_token atsauc arī visus piekļuves tokenus.
// Ja Google neatbild, rinda tik un tā tiek izdzēsta: Vaibo vairs nevar Classroom lasīt.
export async function revokeTokens(userId: string): Promise<void> {
  if (isClassroomMock()) return;
  const admin = createAdminClient();
  const { data } = await admin.from("classroom_tokens").select("access_token, refresh_token").eq("user_id", userId).maybeSingle();
  const token = (data as { access_token: string; refresh_token: string | null } | null)?.refresh_token ?? data?.access_token;
  if (token) {
    try {
      const res = await fetch(REVOKE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token }),
        redirect: "error",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) console.error(LOG, "revoke", res.status);
    } catch (err) {
      console.error(LOG, "revoke", err instanceof Error ? err.name : "unknown");
    }
  }
  const { error } = await admin.from("classroom_tokens").delete().eq("user_id", userId);
  if (error) console.error(LOG, "delete", error.message);
}

import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { addToGuild } from "@/lib/discord";
import { reasonFromCallbackError, type SignInError } from "@/lib/auth/errors";
import { PROVIDER_COOKIE } from "@/lib/auth/providers";
import { saveTokens } from "@/lib/classroom/tokens";

const LOG_MAX_CHARS = 64;
// Google piekļuves tokens dzīvo stundu. Precīzu laiku Supabase sesija nepadod.
const GOOGLE_TOKEN_TTL_S = 3600;
const CLUB_SLUG = /^[a-z0-9-]{2,40}$/;

// OAuth atgriešanās: apmaina kodu pret sesiju. Discord lietotāju pievieno Vaibo serverim.
// Katra kļūda ved uz /ienakt/kluda ar iemeslu. Nodrošinātāja kļūdas tekstu tālāk nedod.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const fail = (reason: SignInError) => {
    const provider = request.cookies.get(PROVIDER_COOKIE)?.value;
    const kas = provider ? `&kas=${encodeURIComponent(provider)}` : "";
    const res = NextResponse.redirect(`${origin}/ienakt/kluda?iemesls=${reason}${kas}`);
    res.cookies.delete(PROVIDER_COOKIE);
    return res;
  };

  const providerError = searchParams.get("error");
  if (providerError) {
    // Vērtības nāk no URL: īsas un JSON formā, lai žurnālā nevar ielikt jaunas rindas.
    const clip = (v: string | null) => JSON.stringify((v ?? "").slice(0, LOG_MAX_CHARS));
    console.error("auth callback provider", clip(providerError), clip(searchParams.get("error_code")));
    return fail(reasonFromCallbackError(providerError));
  }

  const code = searchParams.get("code");
  if (!code) return fail("kods");

  const sb = await createClient();
  const { data, error } = await sb.auth.exchangeCodeForSession(code);
  if (error || !data.session) {
    console.error("auth callback", error?.message);
    return fail("sesija");
  }

  const { user, session } = data;
  if (user.app_metadata?.provider === "discord" && session.provider_token) {
    await addToGuild(String(user.user_metadata?.provider_id ?? ""), session.provider_token);
  }
  // Classroom piesaiste (BACKLOG punkts 13): Google tokenus glabā tikai serverī, tabulā classroom_tokens.
  // Atpakaļ ved tikai uz Vaibo grupas adresi no sluga, svešu redirect nepieņem.
  const classroomSlug = searchParams.get("classroom");
  if (classroomSlug && CLUB_SLUG.test(classroomSlug)) {
    const isGoogle = (user.identities ?? []).some((i) => i.provider === "google");
    const saved =
      isGoogle && session.provider_token
        ? await saveTokens(user.id, {
            access_token: session.provider_token,
            refresh_token: session.provider_refresh_token ?? null,
            expires_in: GOOGLE_TOKEN_TTL_S,
          })
        : false;
    const res = NextResponse.redirect(`${origin}/g/${classroomSlug}/uzdevumi${saved ? "" : "?classroom=kluda"}`);
    res.cookies.delete(PROVIDER_COOKIE);
    return res;
  }

  const res = NextResponse.redirect(`${origin}/sakums`);
  res.cookies.delete(PROVIDER_COOKIE);
  return res;
}

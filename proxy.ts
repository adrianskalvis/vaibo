import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { perfLogEnabled, timedFetch } from "@/lib/perf/timed-fetch";

// Atjauno Supabase sesijas sīkdatnes katram pieprasījumam.
export async function proxy(request: NextRequest) {
  // Ja redirect adrese nav Supabase atļauto sarakstā, Supabase sūta kodu vai kļūdu uz Site URL (/).
  // Tad to pārsūta uz /auth/callback, lai lietotājs neatrastos sākumlapā bez sesijas un bez ziņas.
  const { pathname, searchParams } = request.nextUrl;
  if (pathname === "/" && (searchParams.has("code") || searchParams.has("error"))) {
    const target = request.nextUrl.clone();
    target.pathname = "/auth/callback";
    return NextResponse.redirect(target);
  }
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    ...(perfLogEnabled ? { global: { fetch: timedFetch } } : {}),
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // getClaims atjauno beigušos sesiju un pārbauda parakstu lokāli (ES256), bez /auth/v1/user katrā pieprasījumā.
  await supabase.auth.getClaims();
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|stickers/|vaibins/|.*\\.(?:svg|png|jpg|webp|ico)$).*)"],
};

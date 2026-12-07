import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { addToGuild } from "@/lib/discord";

// OAuth atgriešanās: apmaina kodu pret sesiju. Discord lietotāju pievieno Vaibo serverim.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  if (!code) return NextResponse.redirect(`${origin}/ienakt?kluda=kods`);

  const sb = await createClient();
  const { data, error } = await sb.auth.exchangeCodeForSession(code);
  if (error || !data.session) {
    console.error("auth callback", error?.message);
    return NextResponse.redirect(`${origin}/ienakt?kluda=sesija`);
  }

  const { user, session } = data;
  if (user.app_metadata?.provider === "discord" && session.provider_token) {
    await addToGuild(String(user.user_metadata?.provider_id ?? ""), session.provider_token);
  }
  return NextResponse.redirect(`${origin}/sakums`);
}

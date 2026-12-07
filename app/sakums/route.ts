import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { landingPath } from "@/lib/data/landing";

// OAuth atgriešanās (/auth/callback) un sākumlapas poga nāk šeit.
export async function GET(request: NextRequest) {
  const { origin } = request.nextUrl;
  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return NextResponse.redirect(`${origin}/ienakt`);
  return NextResponse.redirect(`${origin}${await landingPath(sb, user.id)}`);
}

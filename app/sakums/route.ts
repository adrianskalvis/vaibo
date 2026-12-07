import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

type ClubRef = { slug: string; is_main: boolean } | null;

// Kur iet pēc ienākšanas: jauns lietotājs uz 60 sekunžu plūsmu, pārējie uz savu jaunāko grupu.
export async function GET(request: NextRequest) {
  const { origin } = request.nextUrl;
  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  if (!user) return NextResponse.redirect(`${origin}/ienakt`);

  const { data: profile } = await sb.from("profiles").select("onboarded_at").eq("id", user.id).maybeSingle();
  if (!profile?.onboarded_at) return NextResponse.redirect(`${origin}/ienakt/sakums`);

  const { data: rows } = await sb
    .from("club_members")
    .select("joined_at, clubs(slug, is_main)")
    .eq("user_id", user.id)
    .order("joined_at", { ascending: false })
    .limit(5);
  const clubs = (rows ?? []).map((r) => r.clubs as unknown as ClubRef).filter(Boolean);
  const target = clubs.find((c) => !c!.is_main) ?? clubs[0];
  return NextResponse.redirect(`${origin}/g/${target?.slug ?? "vaibo"}/cats`);
}

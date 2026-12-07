import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

type ClubRef = { slug: string; is_main: boolean } | null;

// Kur iet pēc ienākšanas: jauns lietotājs uz 60 sekunžu plūsmu, pārējie uz savu jaunāko grupu.
export async function landingPath(sb: SupabaseClient, userId: string): Promise<string> {
  const { data: profile } = await sb.from("profiles").select("onboarded_at").eq("id", userId).maybeSingle();
  if (!profile?.onboarded_at) return "/ienakt/sakums";

  const { data: rows } = await sb
    .from("club_members")
    .select("joined_at, clubs(slug, is_main)")
    .eq("user_id", userId)
    .order("joined_at", { ascending: false })
    .limit(5);
  const clubs = (rows ?? []).map((r) => r.clubs as unknown as ClubRef).filter((c): c is NonNullable<ClubRef> => c !== null);
  const target = clubs.find((c) => !c.is_main) ?? clubs[0];
  return `/g/${target?.slug ?? "vaibo"}/cats`;
}

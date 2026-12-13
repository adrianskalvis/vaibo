import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

type ClubRef = { slug: string; is_main: boolean } | null;

// Kur iet pēc ienākšanas: jauns lietotājs uz 60 sekunžu plūsmu, pārējie uz savu jaunāko grupu.
// Vienmēr sesijas lietotājam: onboarded_at ir privāta kolonna (v24), to dod tikai rpc_me.
export async function landingPath(sb: SupabaseClient): Promise<string> {
  const { data: profile } = await sb.rpc("rpc_me").select("id, onboarded_at").maybeSingle<{ id: string; onboarded_at: string | null }>();
  if (!profile?.onboarded_at) return "/ienakt/sakums";

  const { data: rows } = await sb
    .from("club_members")
    .select("joined_at, clubs(slug, is_main)")
    .eq("user_id", profile.id)
    .order("joined_at", { ascending: false })
    .limit(5);
  const clubs = (rows ?? []).map((r) => r.clubs as unknown as ClubRef).filter((c): c is NonNullable<ClubRef> => c !== null);
  const target = clubs.find((c) => !c.is_main) ?? clubs[0];
  return `/g/${target?.slug ?? "vaibo"}/cats`;
}

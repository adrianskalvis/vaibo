import "server-only";
import { getSession } from "@/lib/data/me";
import { getMembers, type MemberRow } from "@/lib/data/clubs";

export interface JoinRequestRow {
  user_id: string;
  username: string;
  avatar_url: string | null;
  created_at: string;
}

export interface SettingsTag {
  id: string;
  slug: string;
  name: string;
}

export interface BannedRow {
  user_id: string;
  username: string;
  created_at: string;
}

export interface ClubSettingsData {
  members: MemberRow[];
  requests: JoinRequestRow[];
  tags: SettingsTag[];
  inviteCode: string | null;
  // Izņemtie, kuriem aizliegts ienākt atkal (club_bans, v32).
  bans: BannedRow[];
  // Grupas dibinātājs: tikai viņš un globālais administrators noņem lomu citam kapteinim (migrācija v30b).
  creatorId: string | null;
}

// Pieteikumu sarakstā ne vairāk kā 100: grupas administrators tos izskata pa vienam.
const MAX_REQUESTS = 100;

// Dati grupas iestatījumu lapai (BACKLOG punkts 30). RLS: pieteikumus redz grupas administrators (see_join_requests),
// ielūguma kodu dod rpc_club_invite tikai grupas administratoriem un globālajam administratoram (v32),
// aizliegumu sarakstu rpc_club_bans tiem pašiem.
// Galvenajai grupai birku un ielūguma koda nav, tāpēc tos nevaicā.
export async function getClubSettings(clubId: string, isMain = false): Promise<ClubSettingsData> {
  const { sb } = await getSession();
  const [members, requestsRes, tagsRes, inviteRes, clubRes, bansRes] = await Promise.all([
    getMembers(clubId),
    sb
      .from("club_join_requests")
      .select("user_id, created_at, profiles!club_join_requests_user_id_fkey(username, avatar_url)")
      .eq("club_id", clubId)
      .eq("status", "pending")
      .order("created_at")
      .limit(MAX_REQUESTS),
    isMain ? Promise.resolve({ data: [], error: null }) : sb.from("club_tags").select("id, slug, name").eq("club_id", clubId).order("slug"),
    isMain ? Promise.resolve({ data: null, error: null }) : sb.rpc("rpc_club_invite", { p_club: clubId }),
    sb.from("clubs").select("created_by").eq("id", clubId).maybeSingle(),
    isMain ? Promise.resolve({ data: [], error: null }) : sb.rpc("rpc_club_bans", { p_club: clubId }),
  ]);
  if (bansRes.error) console.error("getClubSettings bans", bansRes.error.message);
  if (requestsRes.error) console.error("getClubSettings requests", requestsRes.error.message);
  if (tagsRes.error) console.error("getClubSettings tags", tagsRes.error.message);

  const requests = (requestsRes.data ?? [])
    .filter((r) => r.profiles)
    .map((r) => {
      const p = r.profiles as unknown as { username: string; avatar_url: string | null };
      return { user_id: r.user_id as string, username: p.username, avatar_url: p.avatar_url, created_at: r.created_at as string };
    });

  return {
    members,
    requests,
    tags: (tagsRes.data ?? []) as SettingsTag[],
    inviteCode: inviteRes.error ? null : ((inviteRes.data as string | null) ?? null),
    bans: ((bansRes.data ?? []) as BannedRow[]).slice(0, MAX_REQUESTS),
    creatorId: (clubRes.data?.created_by as string | null | undefined) ?? null,
  };
}

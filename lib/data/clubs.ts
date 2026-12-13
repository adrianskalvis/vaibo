import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { createPublicClient } from "@/lib/supabase/public";
import { getMe, getSession } from "@/lib/data/me";
import type { Channel, Club, ClubColor } from "@/lib/types";

export const CLUB_COLUMNS = "id, slug, name, description, color, visibility, interests, is_main, kind";

export interface MyClub extends Club {
  role: "member" | "admin";
}

export const getMyClubs = cache(async (): Promise<MyClub[]> => {
  const { sb, user } = await getSession();
  if (!user) return [];
  const { data, error } = await sb
    .from("club_members")
    .select(`role, joined_at, clubs(${CLUB_COLUMNS})`)
    .eq("user_id", user.id)
    .order("joined_at", { ascending: true });
  if (error) {
    console.error("getMyClubs", error.message);
    return [];
  }
  return (data ?? [])
    .filter((row) => row.clubs)
    .map((row) => ({ ...(row.clubs as unknown as Club), role: row.role as MyClub["role"] }))
    .sort((a, b) => Number(b.is_main) - Number(a.is_main));
});

export interface ClubView extends Club {
  member_count: number;
  isMember: boolean;
  isAdmin: boolean;
  canRead: boolean;
  // Grupas iestatījumi: grupas administrators vai globālais administrators (is_club_admin datubāzē).
  canManage: boolean;
  hasRequested: boolean;
  // Kad lietotājs ienāca grupā. Vajag Vaibiņa sveicienam pirmajā reizē (components/club/GroupWelcome.tsx).
  joinedAt: string | null;
}

// Grupa pēc sluga. Viesim un nebiedram privātai grupai redzams tikai nosaukums un biedru skaits.
// Globālais administrators lasa arī privātās grupas (CLAUDE.md, can_read_club datubāzē).
// Grupas publiskā rinda pēc sluga. Atsevišķi no getClub, lai kanālus un biedrus var sākt lasīt uzreiz pēc id (punkts 34).
export const getClubBase = cache(async (slug: string): Promise<PublicClub | null> => {
  const { sb } = await getSession();
  const { data, error } = await sb
    .from("public_clubs")
    .select("id, slug, name, description, color, visibility, interests, member_count, is_main")
    .eq("slug", slug)
    .maybeSingle();
  if (error) console.error("getClubBase", error.message);
  return (data as PublicClub | null) ?? null;
});

export const getClub = cache(async (slug: string): Promise<ClubView | null> => {
  const { sb, user } = await getSession();
  const pub = await getClubBase(slug);
  if (!pub) return null;

  let isMember = false;
  let isAdmin = false;
  let hasRequested = false;
  let joinedAt: string | null = null;
  let isGlobalAdmin = false;
  let full: Club = { ...(pub as Omit<Club, "kind">), kind: "group" };

  if (user) {
    // Četri neatkarīgi vaicājumi vienā vilnī (agrāk pa vienam pēc kārtas).
    const [{ data: member }, me, { data: clubRow }, { data: req }] = await Promise.all([
      sb.from("club_members").select("role, joined_at").eq("club_id", pub.id).eq("user_id", user.id).maybeSingle(),
      getMe(),
      sb.from("clubs").select(CLUB_COLUMNS).eq("id", pub.id).maybeSingle(),
      sb.from("club_join_requests").select("status").eq("club_id", pub.id).eq("user_id", user.id).maybeSingle(),
    ]);
    isMember = Boolean(member);
    isAdmin = member?.role === "admin";
    joinedAt = member?.joined_at ?? null;
    isGlobalAdmin = Boolean(me?.profile.is_global_admin);
    if (clubRow) full = clubRow as Club;
    hasRequested = !isMember && req?.status === "pending";
  }

  return {
    ...full,
    member_count: pub.member_count ?? 0,
    isMember,
    isAdmin,
    hasRequested,
    joinedAt,
    canRead: pub.visibility === "public" || isMember || isGlobalAdmin,
    canManage: isAdmin || isGlobalAdmin,
  };
});

export const MAIN_CLUB_FALLBACK = "vaibo";

const MAIN_SLUG_CACHE_S = 3600;

// Galvenā grupa (Vaibo). Tajā ir vienīgais forums (punkts 29). Vajag katrā lietotnes lapā, tāpēc kešā uz stundu.
const cachedMainClubSlug = unstable_cache(
  async (): Promise<string> => {
    const { data, error } = await createPublicClient().from("public_clubs").select("slug").eq("is_main", true).maybeSingle();
    if (error) throw new Error(`getMainClubSlug: ${error.message}`); // kļūdu nekešo
    return (data?.slug as string | undefined) ?? MAIN_CLUB_FALLBACK;
  },
  ["main-club-slug"],
  { revalidate: MAIN_SLUG_CACHE_S },
);

export async function getMainClubSlug(): Promise<string> {
  try {
    return await cachedMainClubSlug();
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return MAIN_CLUB_FALLBACK;
  }
}

export const getChannels = cache(async (clubId: string): Promise<Channel[]> => {
  const { sb, user } = await getSession();
  // Viesis lasa skatu public_channels (tikai publiskas grupas). Biedrs lasa tabulu caur RLS.
  const { data, error } = await sb
    .from(user ? "channels" : "public_channels")
    .select("id, club_id, kind, slug, name, position")
    .eq("club_id", clubId)
    .order("position");
  if (error) console.error("getChannels", error.message);
  return (data ?? []) as Channel[];
});

export interface MemberRow {
  user_id: string;
  role: "member" | "admin";
  username: string;
  avatar_url: string | null;
  is_plus: boolean;
}

export const getMembers = cache(async (clubId: string): Promise<MemberRow[]> => {
  const { sb, user } = await getSession();
  if (!user) return [];
  const { data } = await sb
    .from("club_members")
    .select("user_id, role, profiles(username, avatar_url, plus_until)")
    .eq("club_id", clubId)
    .order("role", { ascending: true })
    .limit(200);
  const now = Date.now();
  return (data ?? [])
    .filter((row) => row.profiles)
    .map((row) => {
      const p = row.profiles as unknown as { username: string; avatar_url: string | null; plus_until: string | null };
      return {
        user_id: row.user_id,
        role: row.role as MemberRow["role"],
        username: p.username,
        avatar_url: p.avatar_url,
        is_plus: Boolean(p.plus_until && new Date(p.plus_until).getTime() > now),
      };
    })
    .sort((a, b) => Number(b.role === "admin") - Number(a.role === "admin") || a.username.localeCompare(b.username));
});

export interface PublicClub {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  color: ClubColor;
  visibility: "public" | "private";
  interests: string[] | null;
  member_count: number;
  is_main: boolean;
}

export const getPublicClubs = cache(async (): Promise<PublicClub[]> => {
  const { sb } = await getSession();
  const { data, error } = await sb
    .from("public_clubs")
    .select("id, slug, name, description, color, visibility, interests, member_count, is_main")
    .order("member_count", { ascending: false });
  if (error) console.error("getPublicClubs", error.message);
  return (data ?? []) as PublicClub[];
});

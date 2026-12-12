import "server-only";
import { getSession, levelFor } from "@/lib/data/me";
import { getCover, getOwnedStickers } from "@/lib/data/profile";
import { getFriendsOf, getRelation } from "@/lib/data/friends";
import {
  FRIENDS_PREVIEW,
  SHIPS_PREVIEW,
  pickBadges,
  type CardClub,
  type CardShip,
  type ProfileCardData,
  type ProfileDetailData,
} from "@/lib/profile-card/types";
import type { CoverBg } from "@/lib/types";

interface CardRow {
  id: string;
  username: string;
  avatar_url: string | null;
  bio: string | null;
  cover_bg: CoverBg;
  plus_until: string | null;
  is_global_admin: boolean;
  created_at: string;
}

const CARD_COLUMNS = "id, username, avatar_url, bio, cover_bg, plus_until, is_global_admin, created_at";

// Loma grupā, kurā kartīte atvērta. RLS rāda biedrus tikai tiem, kas grupu drīkst lasīt.
async function clubRole(clubId: string | null, userId: string): Promise<CardClub | null> {
  if (!clubId) return null;
  const { sb } = await getSession();
  const [club, member] = await Promise.all([
    sb.from("clubs").select("name, kind").eq("id", clubId).maybeSingle(),
    sb.from("club_members").select("role").eq("club_id", clubId).eq("user_id", userId).maybeSingle(),
  ]);
  if (club.error) console.error("profileCard club", club.error.message);
  if (member.error) console.error("profileCard member", member.error.message);
  if (!club.data) return null;
  const role = member.data?.role === "admin" ? "admin" : member.data ? "member" : null;
  return {
    name: club.data.name as string,
    role,
    isClass: club.data.kind === "class",
  };
}

async function levelOf(userId: string): Promise<number> {
  const { sb } = await getSession();
  const { data, error } = await sb.rpc("rpc_xp_total", { p_user: userId });
  if (error) console.error("profileCard level", error.message);
  return levelFor(Number(data ?? 0));
}

async function shipsOf(username: string): Promise<CardShip[]> {
  const { sb } = await getSession();
  const { data, error } = await sb
    .from("public_ships")
    .select("id, title, repo_url, demo_url")
    .eq("author", username)
    .order("created_at", { ascending: false })
    .limit(SHIPS_PREVIEW);
  if (error) console.error("profileCard ships", error.message);
  return (data ?? []) as CardShip[];
}

// Kartītes un loga dati vienam lietotājam. null, ja lietotāja nav vai lasītājs nav ienācis.
export async function getProfileCard(username: string, opts: { clubId: string | null; detail: boolean }): Promise<ProfileCardData | ProfileDetailData | null> {
  const { sb, user } = await getSession();
  if (!user) return null;
  const { data, error } = await sb.from("profiles").select(CARD_COLUMNS).eq("username", username).maybeSingle();
  if (error) console.error("profileCard profile", error.message);
  if (!data) return null;
  const p = data as CardRow;

  const [owned, level, relation, club] = await Promise.all([getOwnedStickers(p.id), levelOf(p.id), getRelation(p.id), clubRole(opts.clubId, p.id)]);
  const card: ProfileCardData = {
    id: p.id,
    username: p.username,
    avatarUrl: p.avatar_url,
    bio: p.bio,
    isPlus: Boolean(p.plus_until && new Date(p.plus_until) > new Date()),
    isAdmin: p.is_global_admin,
    level,
    joinedAt: p.created_at,
    isMe: user.id === p.id,
    relation,
    club,
    badges: pickBadges(owned),
  };
  if (!opts.detail) return card;

  const [cover, ships, friends] = await Promise.all([getCover(p.id), shipsOf(p.username), getFriendsOf(p.id)]);
  return {
    ...card,
    coverBg: p.cover_bg,
    cover,
    stickerCount: owned.length,
    friendCount: friends.length,
    ships,
    friends: friends.slice(0, FRIENDS_PREVIEW),
  };
}

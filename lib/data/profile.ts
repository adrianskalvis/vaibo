import "server-only";
import { getSession, levelFor } from "@/lib/data/me";
import type { CoverItem } from "@/lib/stickers";
import type { CoverBg, Sticker } from "@/lib/types";

export interface PublicProfile {
  id: string;
  username: string;
  avatar_url: string | null;
  bio: string | null;
  cover_bg: CoverBg;
  streak: number;
  xp: number;
  plus_until: string | null;
  created_at: string;
}

export async function getProfileByUsername(username: string): Promise<PublicProfile | null> {
  const { sb } = await getSession();
  const { data } = await sb
    .from("profiles")
    .select("id, username, avatar_url, bio, cover_bg, streak, xp, plus_until, created_at")
    .eq("username", username)
    .maybeSingle();
  return (data as PublicProfile) ?? null;
}

export interface OwnedSticker extends Sticker {
  source: string;
  earned_at: string;
}

export async function getOwnedStickers(userId: string): Promise<OwnedSticker[]> {
  const { sb } = await getSession();
  const { data } = await sb
    .from("user_stickers")
    .select("source, earned_at, stickers(id, slug, name, rarity, animated, plus_only, image_path)")
    .eq("user_id", userId)
    .order("earned_at");
  return (data ?? [])
    .filter((r) => r.stickers)
    .map((r) => ({ ...(r.stickers as unknown as Sticker), source: r.source as string, earned_at: r.earned_at as string }));
}

export async function getCover(userId: string): Promise<CoverItem[]> {
  const { sb } = await getSession();
  // profile_stickers ārējā atslēga ir uz user_stickers (īpašumtiesības), tāpēc uzlīmi sasniedz caur to.
  const { data, error } = await sb
    .from("profile_stickers")
    .select("sticker_id, x, y, rotation, scale, z, user_stickers(stickers(slug, name, rarity, image_path))")
    .eq("user_id", userId)
    .order("z");
  if (error) console.error("getCover", error.message);
  type Art = { slug: string; name: string; rarity: Sticker["rarity"]; image_path: string };
  return (data ?? []).flatMap((r) => {
    const art = (r.user_stickers as unknown as { stickers: Art | null } | null)?.stickers;
    return art ? [{ sticker_id: r.sticker_id, x: r.x, y: r.y, rotation: r.rotation, scale: r.scale, z: r.z, art }] : [];
  });
}

// Līmenis no visām nopelnītajām XP (xp_events pozitīvie), nevis no atlikuma.
export async function getLevel(userId: string) {
  const { sb } = await getSession();
  // rpc_xp_total (v23): xp_total pati ir tikai service_role, un līdz v23 te visiem bija 1. līmenis.
  const { data, error } = await sb.rpc("rpc_xp_total", { p_user: userId });
  if (error) console.error("getLevel", error.message);
  const total = Number(data ?? 0);
  const level = levelFor(total);
  const nextAt = 50 * level * level;
  const prevAt = 50 * (level - 1) * (level - 1);
  return { total, level, progress: Math.min(1, (total - prevAt) / Math.max(1, nextAt - prevAt)), toNext: Math.max(0, nextAt - total) };
}

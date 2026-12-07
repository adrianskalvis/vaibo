import "server-only";
import { getSession } from "@/lib/data/me";
import type { Prize } from "@/lib/types";

export async function getPrizes(): Promise<Prize[]> {
  const { sb } = await getSession();
  const { data, error } = await sb.from("public_prizes").select("id, title, description, image_url, xp_cost, stock, plus_only").order("xp_cost");
  if (error) console.error("getPrizes", error.message);
  return (data ?? []) as Prize[];
}

export interface TopRow {
  username: string;
  avatar_url: string | null;
  xp_week: number;
}

export async function getWeeklyTop(): Promise<TopRow[]> {
  const { sb } = await getSession();
  const { data } = await sb.from("weekly_top").select("username, avatar_url, xp_week");
  return (data ?? []) as TopRow[];
}

export interface RaffleRow {
  id: string;
  title: string;
  prize: string;
  draw_at: string;
  drawn_at: string | null;
  seed: string | null;
  winner: string | null;
  entrants: number;
  tickets: number;
}

export async function getRaffles(): Promise<RaffleRow[]> {
  const { sb } = await getSession();
  const { data } = await sb
    .from("public_raffles")
    .select("id, title, prize, draw_at, drawn_at, seed, winner, entrants, tickets")
    .order("draw_at", { ascending: false })
    .limit(4);
  return (data ?? []) as RaffleRow[];
}

export async function getMyTickets(raffleId: string) {
  const { sb, user } = await getSession();
  if (!user) return 0;
  const { data } = await sb.from("raffle_entries").select("tickets").eq("raffle_id", raffleId).eq("user_id", user.id).maybeSingle();
  return (data?.tickets as number) ?? 0;
}

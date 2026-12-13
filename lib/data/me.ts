import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export const PROFILE_COLUMNS =
  "id, username, avatar_url, xp, streak, last_quest_date, is_global_admin, plus_until, interests, onboarded_at, cover_bg, bio, theme, discord_id";

// Viens Supabase klients un lietotājs uz pieprasījumu.
export const getSession = cache(async () => {
  const sb = await createClient();
  const {
    data: { user },
  } = await sb.auth.getUser();
  return { sb, user };
});

export interface Me {
  id: string;
  email: string | null;
  profile: Profile;
  isPlus: boolean;
}

export const getMe = cache(async (): Promise<Me | null> => {
  const { sb, user } = await getSession();
  if (!user) return null;
  // Privātās kolonnas (discord_id, last_quest_date, onboarded_at, theme) lasa tikai rpc_me (v24).
  const { data, error } = await sb.rpc("rpc_me").select(PROFILE_COLUMNS).maybeSingle();
  if (error) {
    console.error("getMe", error.message);
    return null;
  }
  if (!data) return null;
  const profile = data as Profile;
  return {
    id: user.id,
    email: user.email ?? null,
    profile,
    isPlus: Boolean(profile.plus_until && new Date(profile.plus_until) > new Date()),
  };
});

export interface TodayQuest {
  id: string;
  title: string;
  tip: string;
  xp: number;
  quest_date: string;
  done: boolean;
}

// Jaunākais pieejamais uzdevums (RLS rāda tikai quest_date <= šodiena).
export const getTodayQuest = cache(async (): Promise<TodayQuest | null> => {
  const { sb, user } = await getSession();
  if (!user) return null;
  const { data: quest } = await sb
    .from("daily_quests")
    .select("id, title, tip, xp, quest_date")
    .order("quest_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!quest) return null;
  const { count } = await sb
    .from("quest_completions")
    .select("quest_id", { count: "exact", head: true })
    .eq("quest_id", quest.id)
    .eq("user_id", user.id);
  return { ...quest, done: (count ?? 0) > 0 };
});

export function levelFor(totalXp: number) {
  return Math.floor(Math.sqrt(totalXp / 50)) + 1;
}

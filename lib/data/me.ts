import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export const PROFILE_COLUMNS =
  "id, username, avatar_url, xp, streak, last_quest_date, is_global_admin, plus_until, interests, onboarded_at, cover_bg, bio, theme, discord_id";

export interface SessionUser {
  id: string;
  email: string | null;
}

// Viens Supabase klients un lietotājs uz pieprasījumu.
// getClaims pārbauda JWT parakstu ar projekta publisko ES256 atslēgu (JWKS kešā), tāpēc nav tīkla pieprasījuma uz /auth/v1/user.
// Sesiju atjauno proxy.ts. Pilnu lietotāju (identities) dod getAuthUser.
export const getSession = cache(async () => {
  const sb = await createClient();
  const { data, error } = await sb.auth.getClaims();
  if (error) console.error("getSession", error.message);
  const claims = data?.claims;
  const user: SessionUser | null = claims?.sub ? { id: claims.sub, email: typeof claims.email === "string" ? claims.email : null } : null;
  return { sb, user };
});

// Pilns Supabase lietotājs ar identities. Prasa tīkla pieprasījumu, tāpēc tikai tur, kur vajag piesaistītos kontus.
export const getAuthUser = cache(async () => {
  const { sb } = await getSession();
  const {
    data: { user },
  } = await sb.auth.getUser();
  return user;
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
// Izpilde nāk tajā pašā vaicājumā (iegultā quest_completions, tikai šī lietotāja rinda).
export const getTodayQuest = cache(async (): Promise<TodayQuest | null> => {
  const { sb, user } = await getSession();
  if (!user) return null;
  const { data: quest, error } = await sb
    .from("daily_quests")
    .select("id, title, tip, xp, quest_date, quest_completions(quest_id)")
    .eq("quest_completions.user_id", user.id)
    .order("quest_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) console.error("getTodayQuest", error.message);
  if (!quest) return null;
  const { quest_completions: completions, ...rest } = quest;
  return { ...rest, done: (completions ?? []).length > 0 };
});

export function levelFor(totalXp: number) {
  return Math.floor(Math.sqrt(totalXp / 50)) + 1;
}

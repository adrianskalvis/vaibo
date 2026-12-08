"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { safeText } from "@/lib/text-input";
import { getSession } from "@/lib/data/me";
import { COVER_BGS, INTERESTS, type ActionResult } from "@/lib/types";

const interestSlugs = INTERESTS.map((i) => i.slug) as [string, ...string[]];

// 60 sekunžu plūsmas beigas: intereses, onboarded_at un pirmā uzlīme vienā datubāzes funkcijā.
export async function finishOnboarding(interests: string[]): Promise<ActionResult<{ stickerId: string }>> {
  const parsed = z.array(z.enum(interestSlugs)).max(5).safeParse(interests);
  if (!parsed.success) return { ok: false, error: "Nepareizas intereses." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { data, error } = await sb.rpc("rpc_finish_onboarding", { p_interests: parsed.data });
  if (error) {
    console.error("finishOnboarding", error.message);
    return { ok: false, error: "Neizdevās saglabāt. Pamēģini vēlreiz." };
  }
  return { ok: true, data: { stickerId: String(data) } };
}

const placement = z.object({
  sticker_id: z.uuid(),
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  rotation: z.number().min(-180).max(180),
  scale: z.number().min(0.5).max(2),
  z: z.number().int().min(0).max(100),
});
const MAX_ON_COVER = 30;

// Vāks: saglabā visas savas uzlīmes uz vāka. Datubāze atļauj tikai savas (FK uz user_stickers).
export async function saveCover(items: z.input<typeof placement>[]): Promise<ActionResult> {
  const parsed = z.array(placement).max(MAX_ON_COVER, `Uz vāka var būt līdz ${MAX_ON_COVER} uzlīmēm.`).safeParse(items);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };

  const keep = parsed.data.map((p) => p.sticker_id);
  const del = sb.from("profile_stickers").delete().eq("user_id", user.id);
  const { error: delError } = keep.length ? await del.not("sticker_id", "in", `(${keep.join(",")})`) : await del;
  if (delError) {
    console.error("saveCover delete", delError.message);
    return { ok: false, error: "Neizdevās saglabāt vāku." };
  }
  if (keep.length) {
    const rows = parsed.data.map((p) => ({ ...p, user_id: user.id }));
    const { error } = await sb.from("profile_stickers").upsert(rows, { onConflict: "user_id,sticker_id" });
    if (error) {
      console.error("saveCover upsert", error.message);
      return { ok: false, error: "Uz vāka var likt tikai savas uzlīmes." };
    }
  }
  revalidatePath("/u", "layout");
  return { ok: true };
}

const profileSchema = z.object({
  bio: safeText({ max: 160, maxMessage: "Par sevi līdz 160 zīmēm." }).optional(),
  cover_bg: z.enum(COVER_BGS),
});

const PLUS_BGS = new Set(["oglis", "plume"]);

export async function updateProfile(input: z.input<typeof profileSchema>): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  if (PLUS_BGS.has(parsed.data.cover_bg)) {
    const { data: plus } = await sb.rpc("is_plus", { p_user: user.id });
    if (!plus) return { ok: false, error: "Šis vāka fons ir Vaibo+ biedriem." };
  }
  const { error } = await sb.from("profiles").update({ bio: parsed.data.bio || null, cover_bg: parsed.data.cover_bg }).eq("id", user.id);
  if (error) {
    console.error("updateProfile", error.message);
    return { ok: false, error: "Neizdevās saglabāt." };
  }
  revalidatePath("/u", "layout");
  return { ok: true };
}

const ONE_YEAR_S = 60 * 60 * 24 * 365;

export async function setTheme(theme: "dark" | "light"): Promise<ActionResult> {
  if (theme !== "dark" && theme !== "light") return { ok: false, error: "Nepareiza tēma." };
  (await cookies()).set("theme", theme, { path: "/", maxAge: ONE_YEAR_S, sameSite: "lax" });
  const { sb, user } = await getSession();
  if (user) await sb.from("profiles").update({ theme }).eq("id", user.id);
  return { ok: true };
}

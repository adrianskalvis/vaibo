"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { httpsUrlOk, safeText } from "@/lib/text-input";
import { getSession } from "@/lib/data/me";
import { notifyDiscord } from "@/lib/discord";
import { getShipsLeftToday } from "@/lib/data/ships";
import { shipErrorMessage } from "@/lib/ships/limits";
import type { ActionResult } from "@/lib/types";

const schema = z.object({
  clubId: z.uuid().optional(),
  title: safeText({ min: 3, max: 80, minMessage: "Nosaukumam vajag vismaz 3 zīmes." }),
  description: safeText({ max: 500, multiline: true, maxMessage: "Apraksts līdz 500 zīmēm." }).optional(),
  repoUrl: z
    .string()
    .trim()
    .max(200, "Saite līdz 200 zīmēm.")
    .regex(/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/?$/, "Ieliec saiti uz GitHub repozitoriju: https://github.com/lietotajs/projekts"),
  demoUrl: z
    .union([
      z.literal(""),
      z
        .url({ protocol: /^https$/, error: "Demo saitei jāsākas ar https://" })
        .refine((v) => httpsUrlOk(v, 300), "Demo saitē nedrīkst būt atstarpes, pēdiņas un neredzamas zīmes. Līdz 300 zīmēm."),
    ])
    .optional(),
});

// Projekts gaida apstiprinājumu. Pēc tam: 50 XP un uzlīme "Ship it".
// Datubāze atļauj 3 iesniegumus Rīgas dienā un vienu repozitoriju vienreiz (migrācija v20).
export async function submitShip(input: z.input<typeof schema>): Promise<ActionResult<{ id: string; leftToday: number | null }>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Pārbaudi laukus." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const d = parsed.data;
  const { data, error } = await sb
    .from("ships")
    .insert({
      user_id: user.id,
      club_id: d.clubId ?? null,
      title: d.title,
      description: d.description || null,
      repo_url: d.repoUrl.replace(/\/$/, ""),
      demo_url: d.demoUrl || null,
    })
    .select("id")
    .single();
  if (error) {
    console.error("submitShip", error.code, error.message);
    return { ok: false, error: shipErrorMessage(error) };
  }
  revalidatePath("/", "layout");
  return { ok: true, data: { id: data.id, leftToday: await getShipsLeftToday() } };
}

// Apstiprina globālais administrators (rpc_review_ship pārbauda tiesības).
export async function reviewShip(shipId: string, approve: boolean): Promise<ActionResult> {
  if (!z.uuid().safeParse(shipId).success) return { ok: false, error: "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_review_ship", { p_ship: shipId, p_approve: approve });
  if (error) {
    console.error("reviewShip", error.message);
    return { ok: false, error: "Neizdevās. Vai tev ir administratora tiesības?" };
  }
  if (approve) {
    const { data } = await sb.from("ships").select("title, clubs(slug)").eq("id", shipId).maybeSingle();
    const slug = (data?.clubs as unknown as { slug: string } | null)?.slug;
    if (data) await notifyDiscord("projekts", data.title, slug ? `/g/${slug}/projekti` : "/projekti");
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

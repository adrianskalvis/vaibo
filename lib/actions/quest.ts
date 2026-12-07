"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/data/me";
import type { ActionResult } from "@/lib/types";

const schema = z.object({
  questId: z.uuid(),
  answer: z.string().trim().min(1, "Ieraksti atbildi.").max(200),
});

// Uzdevums, XP un sērija vienā transakcijā datubāzē (rpc_complete_quest).
export async function completeQuest(input: { questId: string; answer: string }): Promise<ActionResult<{ streak: number }>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };

  const { data, error } = await sb.rpc("rpc_complete_quest", {
    p_quest: parsed.data.questId,
    p_answer: parsed.data.answer,
  });
  if (error) {
    if (error.message.includes("Nepareiza atbilde")) return { ok: false, error: "Nav pareizi. Pamēģini vēlreiz." };
    if (error.message.includes("Uzdevums nav aktīvs")) return { ok: false, error: "Šis uzdevums jau beidzies. Pārlādē lapu, lai redzētu šodienas uzdevumu." };
    if (error.code === "23505") return { ok: false, error: "Šodienas uzdevums jau ir izdarīts." };
    console.error("completeQuest", error.message);
    return { ok: false, error: "Neizdevās saglabāt. Pamēģini vēlreiz." };
  }
  revalidatePath("/", "layout");
  return { ok: true, data: { streak: Number(data) } };
}

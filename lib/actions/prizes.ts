"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/data/me";
import type { ActionResult } from "@/lib/types";

// Noliktava, XP atlikums un pasūtījums vienā transakcijā (rpc_redeem).
export async function redeemPrize(prizeId: string): Promise<ActionResult<{ orderId: string }>> {
  if (!z.uuid().safeParse(prizeId).success) return { ok: false, error: "Nepareiza balva." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { data, error } = await sb.rpc("rpc_redeem", { p_prize: prizeId });
  if (error) {
    const known = ["Nepietiek XP", "Balva ir beigusies", "Balva nav pieejama", "tikai Vaibo+"];
    const hit = known.find((k) => error.message.includes(k));
    if (!hit) console.error("redeemPrize", error.message);
    const texts: Record<string, string> = {
      "Nepietiek XP": "Nepietiek XP. Izpildi uzdevumus un iesniedz projektus.",
      "Balva ir beigusies": "Šī balva ir beigusies.",
      "Balva nav pieejama": "Šī balva vairs nav pieejama.",
      "tikai Vaibo+": "Šī balva ir Vaibo+ biedriem.",
    };
    return { ok: false, error: hit ? texts[hit] : "Neizdevās. Pamēģini vēlreiz." };
  }
  revalidatePath("/balvas");
  revalidatePath("/", "layout");
  return { ok: true, data: { orderId: String(data) } };
}

"use server";

import { z } from "zod";
import { getSession } from "@/lib/data/me";
import type { ActionResult } from "@/lib/types";

const schema = z.object({
  targetType: z.enum(["post", "comment", "profile", "ship", "message"]),
  targetId: z.uuid(),
  reason: z.string().trim().min(3, "Uzraksti, kas nav kārtībā.").max(500),
});

// "Ziņot" ir pie katra ieraksta. Ziņojumu redz globālie administratori.
export async function fileReport(input: z.input<typeof schema>): Promise<ActionResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.from("reports").insert({
    reporter_id: user.id,
    target_type: parsed.data.targetType,
    target_id: parsed.data.targetId,
    reason: parsed.data.reason,
  });
  if (error) {
    console.error("fileReport", error.message);
    return { ok: false, error: "Ziņojums neaizgāja. Pamēģini vēlreiz." };
  }
  return { ok: true };
}

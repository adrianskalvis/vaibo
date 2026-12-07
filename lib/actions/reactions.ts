"use server";

import { z } from "zod";
import { getSession } from "@/lib/data/me";
import { isKnownEmoji } from "@/lib/emoji/catalog";
import type { ActionResult } from "@/lib/types";

// Emoji reakcija ziņai, tēmai vai atbildei. Otrreiz nospiežot to pašu, noņem.
// RLS pārbauda biedrību, trigeris ātrumu un 20 dažādu emoji robežu (migrācija v10).
const COLUMN = { message: "message_id", post: "post_id", comment: "comment_id" } as const;

const schema = z.object({
  kind: z.enum(["message", "post", "comment"]),
  targetId: z.uuid(),
  emoji: z.string().min(1).max(32).refine(isKnownEmoji, "Tādas emoji nav. Izvēlies no saraksta."),
});

export async function toggleEmojiReaction(input: z.input<typeof schema>): Promise<ActionResult<{ added: boolean; id?: string }>> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Reakcija neaizgāja. Pārlādē lapu un pamēģini vēlreiz." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { kind, targetId, emoji } = parsed.data;
  const column = COLUMN[kind];

  const { data: existing, error: findError } = await sb
    .from("emoji_reactions")
    .select("id")
    .eq(column, targetId)
    .eq("user_id", user.id)
    .eq("emoji", emoji)
    .maybeSingle();
  if (findError) {
    console.error("toggleEmojiReaction find", findError.message);
    return { ok: false, error: "Reakcija neaizgāja. Pamēģini vēlreiz." };
  }
  if (existing) {
    const { error } = await sb.from("emoji_reactions").delete().eq("id", existing.id);
    if (error) return { ok: false, error: "Reakcija nenoņēmās. Pamēģini vēlreiz." };
    return { ok: true, data: { added: false } };
  }

  const { data, error } = await sb.from("emoji_reactions").insert({ [column]: targetId, user_id: user.id, emoji }).select("id").single();
  if (error) {
    if (error.message.includes("Pārāk ātri")) return { ok: false, error: "Minūtē var likt vai noņemt 30 reakcijas. Pagaidi minūti." };
    if (error.message.includes("20 dažād")) return { ok: false, error: "Te jau ir 20 dažādas emoji. Spied kādu no tām." };
    if (error.code === "42501") return { ok: false, error: "Reaģēt var tikai grupas biedri. Vispirms ienāc grupā." };
    console.error("toggleEmojiReaction", error.message);
    return { ok: false, error: "Reakcija neaizgāja. Pamēģini vēlreiz." };
  }
  return { ok: true, data: { added: true, id: data.id } };
}

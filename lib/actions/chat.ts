"use server";

import { z } from "zod";
import { getSession } from "@/lib/data/me";
import { GIF_ID, type Gif } from "@/lib/gif";
import { vetGif } from "@/lib/giphy";
import type { ActionResult } from "@/lib/types";

const sendSchema = z
  .object({
    channelId: z.uuid(),
    body: z.string().trim().max(2000, "Ziņa ir par garu. Līdz 2000 zīmēm.").optional(),
    stickerId: z.uuid().optional(),
    gifId: z.string().regex(GIF_ID).optional(),
    attachmentId: z.uuid().optional(),
    replyTo: z.uuid().optional(),
  })
  .refine((v) => Boolean(v.body) || Boolean(v.stickerId) || Boolean(v.gifId) || Boolean(v.attachmentId), "Tukšu ziņu nevar sūtīt.");

// Ziņu raksta lietotājs ar savām tiesībām. RLS pārbauda biedrību, trigeris ātrumu.
// GIF vispirms pārbauda serveris (vetGif), jo messages.gif_id drīkst norādīt tikai uz pārbaudītu giphy_gifs rindu.
export async function sendMessage(input: z.input<typeof sendSchema>): Promise<ActionResult<{ id: string; gif: Gif | null }>> {
  const parsed = sendSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Nepareiza ziņa." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { channelId, body, stickerId, gifId, attachmentId, replyTo } = parsed.data;
  let gif: Gif | null = null;
  if (gifId) {
    const vet = await vetGif(gifId, user.id);
    if (!vet.ok) return { ok: false, error: vet.error };
    gif = vet.gif;
  }
  const { data, error } = await sb
    .from("messages")
    .insert({
      channel_id: channelId,
      author_id: user.id,
      body: body || null,
      sticker_id: stickerId ?? null,
      gif_id: gif?.id ?? null,
      attachment_id: attachmentId ?? null,
      reply_to: replyTo ?? null,
    })
    .select("id")
    .single();
  if (error) {
    if (error.message.includes("Pārāk ātri")) return { ok: false, error: "Pārāk ātri. Pagaidi 10 sekundes." };
    if (error.code === "42501") return { ok: false, error: "Rakstīt var tikai grupas biedri." };
    if (error.message.includes("failu")) return { ok: false, error: "Šo failu šeit pievienot nevar. Augšupielādē to vēlreiz." };
    console.error("sendMessage", error.message);
    return { ok: false, error: "Ziņa neaizgāja. Pamēģini vēlreiz." };
  }
  return { ok: true, data: { id: data.id, gif } };
}

const reactSchema = z.object({ messageId: z.uuid(), stickerId: z.uuid() });

// Uzlīme kā reakcija: otrreiz nospiežot, noņem.
export async function toggleReaction(input: z.input<typeof reactSchema>): Promise<ActionResult<{ added: boolean }>> {
  const parsed = reactSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const key = { message_id: parsed.data.messageId, user_id: user.id, sticker_id: parsed.data.stickerId };
  const { data: existing } = await sb.from("message_reactions").select("message_id").match(key).maybeSingle();
  if (existing) {
    const { error } = await sb.from("message_reactions").delete().match(key);
    if (error) return { ok: false, error: "Neizdevās noņemt." };
    return { ok: true, data: { added: false } };
  }
  const { error } = await sb.from("message_reactions").insert(key);
  if (error) {
    console.error("toggleReaction", error.message);
    return { ok: false, error: "Reakcijai var likt tikai savas uzlīmes." };
  }
  return { ok: true, data: { added: true } };
}

export async function deleteMessage(messageId: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(messageId).success) return { ok: false, error: "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.from("messages").update({ deleted_at: new Date().toISOString() }).eq("id", messageId);
  if (error) return { ok: false, error: "Neizdevās izdzēst." };
  return { ok: true };
}

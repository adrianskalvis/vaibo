"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { safeText } from "@/lib/text-input";
import { getSession } from "@/lib/data/me";
import { serverEnv } from "@/lib/env";
import { MAX_FORWARD, forumLink, type ForwardTarget, type SavedKind } from "@/lib/messages/menu";
import { MESSAGE_COLUMNS, type ChatMessage } from "@/lib/data/chat-types";
import type { ActionResult } from "@/lib/types";

// Ziņas izvēlnes darbības (punkts 26). Tiesības pārbauda datubāze (migrācija v25): RLS, trigeri un RPC.
// Šeit tikai ievades pārbaude un kļūdu teksti latviski.

const P0001 = "P0001";
const dbMessage = (error: { code?: string; message: string }, fallback: string) => (error.code === P0001 ? error.message : fallback);

const editSchema = z.object({
  messageId: z.uuid(),
  body: safeText({ min: 1, max: 2000, multiline: true, minMessage: "Tukšu ziņu saglabāt nevar.", maxMessage: "Ziņa ir par garu. Līdz 2000 zīmēm." }),
});

export async function editMessage(input: z.input<typeof editSchema>): Promise<ActionResult> {
  const parsed = editSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { data, error } = await sb
    .from("messages")
    .update({ body: parsed.data.body })
    .eq("id", parsed.data.messageId)
    .eq("author_id", user.id)
    .is("deleted_at", null)
    .select("id");
  if (error) {
    console.error("editMessage", error.code, error.message);
    return { ok: false, error: dbMessage(error, "Neizdevās saglabāt. Pamēģini vēlreiz.") };
  }
  if (!data?.length) return { ok: false, error: "Labot var tikai savu ziņu." };
  return { ok: true };
}

// Kanāli, kuros lietotājs drīkst rakstīt: čata kanāli grupās, kurās viņš ir biedrs.
export async function getForwardTargets(): Promise<ActionResult<ForwardTarget[]>> {
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { data, error } = await sb
    .from("club_members")
    .select("clubs(id, name, slug, visibility, color, channels(id, name, kind))")
    .eq("user_id", user.id);
  if (error) {
    console.error("getForwardTargets", error.message);
    return { ok: false, error: "Neizdevās ielādēt kanālus." };
  }
  type Row = { clubs: { id: string; name: string; slug: string; visibility: string; color: string; channels: { id: string; name: string; kind: string }[] } | null };
  const targets = ((data ?? []) as unknown as Row[]).flatMap(({ clubs: c }) =>
    c
      ? c.channels
          .filter((ch) => ch.kind === "chat")
          .map((ch) => ({ channelId: ch.id, channelName: ch.name, clubId: c.id, clubName: c.name, clubSlug: c.slug, color: c.color, isPrivate: c.visibility !== "public" }))
      : [],
  );
  targets.sort((a, b) => a.clubName.localeCompare(b.clubName, "lv"));
  return { ok: true, data: targets };
}

const forwardSchema = z.object({
  messageIds: z.array(z.uuid()).min(1).max(MAX_FORWARD, `Vienā reizē var pārsūtīt līdz ${MAX_FORWARD} ziņām.`),
  channelId: z.uuid(),
});

// Pārsūtīšana: katra ziņa kļūst par jaunu ziņu ar forwarded_from. Secība saglabājas.
// Privātas grupas noteikumu un ātrumu pārbauda trigeri check_message_forward un check_message_insert.
export async function forwardMessages(input: z.input<typeof forwardSchema>): Promise<ActionResult<{ count: number; messages: ChatMessage[] }>> {
  const parsed = forwardSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const messages: ChatMessage[] = [];
  for (const id of parsed.data.messageIds) {
    const { data, error } = await sb
      .from("messages")
      .insert({ channel_id: parsed.data.channelId, author_id: user.id, forwarded_from: id })
      .select(MESSAGE_COLUMNS)
      .single();
    if (error) {
      console.error("forwardMessages", error.code, error.message);
      const text = error.code === "42501" ? "Šajā kanālā tu rakstīt nevari." : dbMessage(error, "Pārsūtīt neizdevās. Pamēģini vēlreiz.");
      return { ok: false, error: messages.length ? `Pārsūtītas ${messages.length}. ${text}` : text };
    }
    messages.push(data as ChatMessage);
  }
  return { ok: true, data: { count: messages.length, messages } };
}

const forumForwardSchema = z.object({ postId: z.uuid(), commentId: z.uuid().optional(), channelId: z.uuid() });

// Foruma tēmu vai atbildi pārsūta kā saiti čatā. Privātas grupas tēma paliek tajā pašā grupā.
export async function forwardForumItem(input: z.input<typeof forumForwardSchema>): Promise<ActionResult> {
  const parsed = forumForwardSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { postId, commentId, channelId } = parsed.data;
  // RLS: tēmu redz tikai tas, kurš drīkst to lasīt.
  const [{ data: post }, { data: channel }] = await Promise.all([
    sb.from("posts").select("id, title, club_id, clubs(slug, visibility)").eq("id", postId).maybeSingle(),
    sb.from("channels").select("id, club_id").eq("id", channelId).maybeSingle(),
  ]);
  const club = post?.clubs as unknown as { slug: string; visibility: string } | null;
  if (!post || !club || !channel) return { ok: false, error: "Šo ierakstu pārsūtīt nevar." };
  if (club.visibility !== "public" && post.club_id !== channel.club_id) {
    return { ok: false, error: "Privātas grupas ierakstu var pārsūtīt tikai tajā pašā grupā." };
  }
  if (commentId) {
    const { data: comment } = await sb.from("comments").select("id").eq("id", commentId).eq("post_id", postId).maybeSingle();
    if (!comment) return { ok: false, error: "Šo atbildi pārsūtīt nevar." };
  }
  const link = forumLink(serverEnv.siteUrl, club.slug, post.id, commentId);
  const body = `${commentId ? "Atbilde forumā" : "Tēma forumā"}: ${post.title}\n${link}`;
  const { error } = await sb.from("messages").insert({ channel_id: channelId, author_id: user.id, body });
  if (error) {
    console.error("forwardForumItem", error.code, error.message);
    return { ok: false, error: error.code === "42501" ? "Šajā kanālā tu rakstīt nevari." : dbMessage(error, "Pārsūtīt neizdevās. Pamēģini vēlreiz.") };
  }
  return { ok: true };
}

const savedSchema = z.object({ kind: z.enum(["message", "post", "comment"]), id: z.uuid() });
const SAVED_COLUMN: Record<SavedKind, "message_id" | "post_id" | "comment_id"> = { message: "message_id", post: "post_id", comment: "comment_id" };

// "Saglabāt sev": otrreiz nospiežot, noņem. Sarakstu redz tikai pats (RLS read_saved).
export async function toggleSaved(input: z.input<typeof savedSchema>): Promise<ActionResult<{ saved: boolean }>> {
  const parsed = savedSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const column = SAVED_COLUMN[parsed.data.kind];
  const { data: removed, error: delError } = await sb.from("saved_items").delete().eq("user_id", user.id).eq(column, parsed.data.id).select("id");
  if (delError) {
    console.error("toggleSaved delete", delError.message);
    return { ok: false, error: "Neizdevās noņemt. Pamēģini vēlreiz." };
  }
  if (removed?.length) {
    revalidatePath("/saglabatas");
    return { ok: true, data: { saved: false } };
  }
  const { error } = await sb.from("saved_items").insert({ user_id: user.id, [column]: parsed.data.id });
  if (error) {
    console.error("toggleSaved insert", error.code, error.message);
    return { ok: false, error: error.code === "42501" ? "Šo ierakstu saglabāt nevar." : dbMessage(error, "Neizdevās saglabāt. Pamēģini vēlreiz.") };
  }
  revalidatePath("/saglabatas");
  return { ok: true, data: { saved: true } };
}

const pinSchema = z.object({ messageId: z.uuid(), channelId: z.uuid(), pin: z.boolean() });

// "Piespraust visiem": tikai grupas administrators (RLS add_pin un remove_pin), līdz 50 kanālā (trigeris).
export async function setPinned(input: z.input<typeof pinSchema>): Promise<ActionResult> {
  const parsed = pinSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { messageId, channelId, pin } = parsed.data;
  if (pin) {
    const { error } = await sb.from("channel_pins").insert({ message_id: messageId, channel_id: channelId });
    if (!error || error.code === "23505") return { ok: true };
    console.error("setPinned insert", error.code, error.message);
    return { ok: false, error: error.code === "42501" ? "Piespraust var tikai grupas administrators." : dbMessage(error, "Neizdevās piespraust.") };
  }
  const { data, error } = await sb.from("channel_pins").delete().eq("message_id", messageId).select("message_id");
  if (error) {
    console.error("setPinned delete", error.message);
    return { ok: false, error: "Neizdevās atspraust." };
  }
  if (!data?.length) return { ok: false, error: "Atspraust var tikai grupas administrators." };
  return { ok: true };
}

const forumEditSchema = z.object({
  kind: z.enum(["post", "comment"]),
  id: z.uuid(),
  body: safeText({ min: 1, max: 5000, multiline: true, minMessage: "Tukšu tekstu saglabāt nevar.", maxMessage: "Teksts līdz 5000 zīmēm." }),
  path: z.string().regex(/^\/g\/[a-z0-9-]{2,40}\/forums\/[0-9a-f-]{36}$/),
});

// Savas tēmas vai atbildes teksta labošana (rpc_edit_forum_item, v25). Garumu pārbauda datubāze.
export async function editForumItem(input: z.input<typeof forumEditSchema>): Promise<ActionResult> {
  const parsed = forumEditSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_edit_forum_item", { p_kind: parsed.data.kind, p_id: parsed.data.id, p_body: parsed.data.body });
  if (error) {
    console.error("editForumItem", error.code, error.message);
    if (error.code === "23514") return { ok: false, error: parsed.data.kind === "post" ? "Tēmas tekstam vajag 10 līdz 5000 zīmes." : "Atbilde līdz 3000 zīmēm." };
    return { ok: false, error: dbMessage(error, "Neizdevās saglabāt. Pamēģini vēlreiz.") };
  }
  revalidatePath(parsed.data.path);
  return { ok: true };
}

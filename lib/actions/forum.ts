"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { safeText } from "@/lib/text-input";
import { getSession } from "@/lib/data/me";
import { notifyDiscord } from "@/lib/discord";
import { FORUM_TAGS } from "@/lib/forum-tags";
import { GIF_ID } from "@/lib/gif";
import { vetGif } from "@/lib/giphy";
import type { ActionResult } from "@/lib/types";

const topicSchema = z.object({
  clubId: z.uuid(),
  clubSlug: z.string().regex(/^[a-z0-9-]{2,40}$/),
  title: safeText({ min: 3, max: 140, minMessage: "Virsrakstam vajag vismaz 3 zīmes.", maxMessage: "Virsraksts līdz 140 zīmēm." }),
  body: safeText({ min: 10, max: 5000, multiline: true, minMessage: "Pastāsti vairāk. Vismaz 10 zīmes.", maxMessage: "Teksts līdz 5000 zīmēm." }),
  tags: z.array(z.enum(FORUM_TAGS)).min(1, "Izvēlies vismaz 1 birku.").max(3, "Ne vairāk kā 3 birkas."),
  gifId: z.string().regex(GIF_ID).optional(),
  attachmentId: z.uuid().optional(),
  groupTagIds: z.array(z.uuid()).max(3, "Ne vairāk kā 3 grupu birkas.").default([]),
});

// GIF pārbauda serveris pirms ieraksta (lib/giphy.ts). Atgriež ID vai kļūdas tekstu.
async function vetOptionalGif(gifId: string | undefined, userId: string): Promise<{ id: string | null } | { error: string }> {
  if (!gifId) return { id: null };
  const vet = await vetGif(gifId, userId);
  return vet.ok ? { id: vet.gif.id } : { error: vet.error };
}

export async function createTopic(input: z.input<typeof topicSchema>): Promise<ActionResult<{ id: string }>> {
  const parsed = topicSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Pārbaudi laukus." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { clubId, clubSlug, title, body, tags } = parsed.data;
  const gif = await vetOptionalGif(parsed.data.gifId, user.id);
  if ("error" in gif) return { ok: false, error: gif.error };
  const { data, error } = await sb
    .from("posts")
    .insert({ club_id: clubId, author_id: user.id, title, body, tags, gif_id: gif.id, attachment_id: parsed.data.attachmentId ?? null })
    .select("id")
    .single();
  if (error) {
    console.error("createTopic", error.message);
    if (error.message.includes("failu")) return { ok: false, error: "Šo failu šeit pievienot nevar. Augšupielādē to vēlreiz." };
    return { ok: false, error: error.code === "42501" ? "Rakstīt var tikai grupas biedri." : "Tēma netika saglabāta." };
  }
  const path = `/g/${clubSlug}/forums/${data.id}`;
  await notifyDiscord("tēma", title, path);
  // Grupu birkas pārbauda datubāze: tikai savas grupas birka (rpc_set_post_club_tags, migrācija v28).
  if (parsed.data.groupTagIds.length) {
    const { error: tagError } = await sb.rpc("rpc_set_post_club_tags", { p_post: data.id, p_tags: parsed.data.groupTagIds });
    if (tagError) {
      console.error("createTopic tags", tagError.code, tagError.message);
      revalidatePath(`/g/${clubSlug}/forums`);
      return { ok: true, data: { id: data.id }, error: tagError.code === "P0001" ? tagError.message : "Tēma saglabāta, bet grupas birka netika pielikta." };
    }
  }
  revalidatePath(`/g/${clubSlug}/forums`);
  return { ok: true, data: { id: data.id } };
}

const commentSchema = z
  .object({
    postId: z.uuid(),
    parentId: z.uuid().optional(),
    body: safeText({ max: 3000, multiline: true, maxMessage: "Atbilde līdz 3000 zīmēm." }),
    gifId: z.string().regex(GIF_ID).optional(),
    attachmentId: z.uuid().optional(),
    path: z.string().regex(/^\/g\/[a-z0-9-]{2,40}\/forums\/[0-9a-f-]{36}$/),
  })
  .refine((v) => v.body.length > 0 || Boolean(v.gifId) || Boolean(v.attachmentId), "Tukšu atbildi nevar sūtīt.");

export async function addComment(input: z.input<typeof commentSchema>): Promise<ActionResult> {
  const parsed = commentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const gif = await vetOptionalGif(parsed.data.gifId, user.id);
  if ("error" in gif) return { ok: false, error: gif.error };
  const { error } = await sb.from("comments").insert({
    post_id: parsed.data.postId,
    parent_id: parsed.data.parentId ?? null,
    author_id: user.id,
    body: parsed.data.body,
    gif_id: gif.id,
    attachment_id: parsed.data.attachmentId ?? null,
  });
  if (error) {
    console.error("addComment", error.message);
    if (error.message.includes("failu")) return { ok: false, error: "Šo failu šeit pievienot nevar. Augšupielādē to vēlreiz." };
    return { ok: false, error: error.code === "42501" ? "Atbildēt var tikai grupas biedri." : "Atbilde netika saglabāta." };
  }
  revalidatePath(parsed.data.path);
  return { ok: true };
}

const deleteSchema = z.object({
  kind: z.enum(["post", "comment"]),
  id: z.uuid(),
  path: z.string().regex(/^\/g\/[a-z0-9-]{2,40}\/forums\/[0-9a-f-]{36}$/),
});

const DELETE_RPC = { post: "rpc_delete_post", comment: "rpc_delete_comment" } as const;
const DELETE_ARG = { post: "p_post", comment: "p_comment" } as const;

// Mīkstā dzēšana (migrācija v18). Drīkst autors, grupas kapteinis un globālais administrators, to pārbauda datubāze.
// Rinda paliek ziņojumu izskatīšanai, lasītāji to vairs neredz.
export async function deleteForumItem(input: z.input<typeof deleteSchema>): Promise<ActionResult> {
  const parsed = deleteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { kind, id, path } = parsed.data;
  const { error } = await sb.rpc(DELETE_RPC[kind], { [DELETE_ARG[kind]]: id });
  if (error) {
    console.error("deleteForumItem", kind, error.code, error.message);
    return { ok: false, error: error.code === "P0001" ? error.message : "Neizdevās izdzēst. Pamēģini vēlreiz." };
  }
  revalidatePath(kind === "post" ? path.replace(/\/[0-9a-f-]{36}$/, "") : path);
  return { ok: true };
}

const voteSchema = z.object({ postId: z.uuid(), value: z.union([z.literal(-1), z.literal(0), z.literal(1)]) });

// Balss: 1, -1 vai 0 (noņemt). Rezultātu pārrēķina datubāzes trigeris.
export async function vote(input: z.input<typeof voteSchema>): Promise<ActionResult> {
  const parsed = voteSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { postId, value } = parsed.data;
  const { error } =
    value === 0
      ? await sb.from("votes").delete().eq("post_id", postId).eq("user_id", user.id)
      : await sb.from("votes").upsert({ post_id: postId, user_id: user.id, value });
  if (error) {
    console.error("vote", error.message);
    return { ok: false, error: "Balsot var tikai grupas biedri." };
  }
  return { ok: true };
}

const clubTagSchema = z.object({
  clubId: z.uuid(),
  slug: z.string().regex(/^[a-z0-9-]{2,30}$/, "Birkā tikai mazie burti, cipari un defise, 2 līdz 30 zīmes."),
  name: safeText({ min: 1, max: 30, minMessage: "Ieraksti nosaukumu.", maxMessage: "Nosaukums līdz 30 zīmēm." }),
});

// Jauna grupas birka. Tiesības un limitu (3 grupai) pārbauda rpc_create_club_tag.
export async function createClubTag(input: z.input<typeof clubTagSchema>): Promise<ActionResult<{ id: string }>> {
  const parsed = clubTagSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Pārbaudi laukus." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { data, error } = await sb.rpc("rpc_create_club_tag", { p_club: parsed.data.clubId, p_slug: parsed.data.slug, p_name: parsed.data.name });
  if (error) {
    console.error("createClubTag", error.code, error.message);
    if (error.code === "23505") return { ok: false, error: "Tāda birka jau ir. Izvēlies citu." };
    return { ok: false, error: error.code === "P0001" ? error.message : "Birka netika izveidota. Pamēģini vēlreiz." };
  }
  revalidatePath("/g/[slug]/[kanals]", "page");
  return { ok: true, data: { id: data as string } };
}

// Grupas birkas dzēšana. Tiesības (grupas vai globālais administrators) un pēdējās birkas aizsardzību pārbauda rpc_delete_club_tag.
// Tēmas paliek, pazūd tikai to saite ar šo birku.
export async function deleteClubTag(tagId: string): Promise<ActionResult> {
  const parsed = z.uuid().safeParse(tagId);
  if (!parsed.success) return { ok: false, error: "Birka nav atrasta." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_delete_club_tag", { p_tag: parsed.data });
  if (error) {
    console.error("deleteClubTag", error.code, error.message);
    return { ok: false, error: error.code === "P0001" ? error.message : "Birka netika izdzēsta. Pamēģini vēlreiz." };
  }
  revalidatePath("/g/[slug]/[kanals]", "page");
  return { ok: true };
}

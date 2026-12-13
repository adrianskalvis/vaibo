import "server-only";
import { unstable_cache } from "next/cache";
import { getSession } from "@/lib/data/me";
import { createPublicClient } from "@/lib/supabase/public";
import { gifsById } from "@/lib/giphy";
import { attachmentsById, type Attachment } from "@/lib/files/attachment";
import type { Gif } from "@/lib/gif";
import type { Sticker } from "@/lib/types";

import { MESSAGE_COLUMNS, type ChatAuthor, type ChatEmojiReaction, type ChatMessage, type ChatReaction } from "@/lib/data/chat-types";

export type { ChatAuthor, ChatEmojiReaction, ChatMessage, ChatReaction };

const PAGE = 60;

type AuthorRow = { username: string; avatar_url: string | null; plus_until: string | null } | null;

function toAuthor(p: NonNullable<AuthorRow>, now: number): ChatAuthor {
  return { username: p.username, avatar_url: p.avatar_url, is_plus: Boolean(p.plus_until && new Date(p.plus_until).getTime() > now) };
}

function splitRows(rows: unknown[] | null, authors: Record<string, ChatAuthor>, now: number): ChatMessage[] {
  return ((rows ?? []) as (ChatMessage & { profiles: unknown })[]).map((row) => {
    const p = row.profiles as AuthorRow;
    if (p) authors[row.author_id] = toAuthor(p, now);
    const { profiles: _ignored, ...message } = row;
    void _ignored;
    return message as ChatMessage;
  });
}

export async function getChatData(channelId: string) {
  // Laiks pirms vaicājumiem: no tā čats ielasa ziņas, kas atnāca, kamēr lapa ielādējās (ChatView catchUp).
  const loadedAt = new Date().toISOString();
  const { sb, user } = await getSession();
  const [{ data: rows, error }, { data: pinRows, error: pinError }, { data: savedRows }] = await Promise.all([
    sb.from("messages").select(`${MESSAGE_COLUMNS}, profiles(username, avatar_url, plus_until)`).eq("channel_id", channelId).order("created_at", { ascending: false }).limit(PAGE),
    sb.from("channel_pins").select("message_id").eq("channel_id", channelId).order("pinned_at", { ascending: false }),
    user ? sb.from("saved_items").select("message_id").eq("user_id", user.id).not("message_id", "is", null) : Promise.resolve({ data: [] as { message_id: string }[] }),
  ]);
  if (error) console.error("getChatData", error.message);
  if (pinError) console.error("getChatData pins", pinError.message);

  const now = Date.now();
  const authors: Record<string, ChatAuthor> = {};
  const messages = splitRows(rows, authors, now).reverse();
  const pins = (pinRows ?? []).map((r) => r.message_id as string);

  // Pārsūtīto ziņu oriģināli un piespraustās ziņas, kas nav starp pēdējām 60. RLS atstāj tikai lasāmās.
  const loaded = new Set(messages.map((m) => m.id));
  const extraIds = [...new Set([...messages.map((m) => m.forwarded_from), ...pins])].filter((id): id is string => Boolean(id) && !loaded.has(id as string));
  const { data: extraRows } = extraIds.length
    ? await sb.from("messages").select(`${MESSAGE_COLUMNS}, profiles(username, avatar_url, plus_until)`).in("id", extraIds)
    : { data: [] };
  const extras = splitRows(extraRows, authors, now);
  const all = [...messages, ...extras];

  const ids = messages.map((m) => m.id);
  const [{ data: reactions }, { data: emojiReactions, error: emojiError }, gifs, attachments] = await Promise.all([
    ids.length ? sb.from("message_reactions").select("message_id, user_id, sticker_id").in("message_id", ids) : Promise.resolve({ data: [] as ChatReaction[] }),
    ids.length
      ? sb.from("emoji_reactions").select("id, message_id, user_id, emoji").in("message_id", ids).order("created_at")
      : Promise.resolve({ data: [] as ChatEmojiReaction[], error: null }),
    all.length ? gifsById(sb, all.map((m) => m.gif_id)) : Promise.resolve({} as Record<string, Gif>),
    all.length ? attachmentsById(sb, all.filter((m) => !m.deleted_at).map((m) => m.attachment_id)) : Promise.resolve({} as Record<string, Attachment>),
  ]);
  if (emojiError) console.error("getChatData emoji", emojiError.message);

  return {
    loadedAt,
    messages,
    extras: Object.fromEntries(extras.map((m) => [m.id, m])) as Record<string, ChatMessage>,
    pins,
    savedIds: (savedRows ?? []).map((r) => r.message_id as string),
    authors,
    reactions: (reactions ?? []) as ChatReaction[],
    emojiReactions: (emojiReactions ?? []) as ChatEmojiReaction[],
    gifs,
    attachments,
  };
}

// Uzlīmju katalogs ir vienāds visiem, tāpēc tas ir kešā 5 minūtes (punkts 34).
// Skats public_stickers, lai katalogu redz arī viesis (sākumlapa). Tabula stickers viesim ir slēgta.
const STICKER_CACHE_S = 300;

const cachedStickers = unstable_cache(
  async (): Promise<Sticker[]> => {
    const { data, error } = await createPublicClient()
      .from("public_stickers")
      .select("id, slug, name, rarity, animated, plus_only, image_path")
      .order("slug");
    if (error) throw new Error(`getAllStickers: ${error.message}`); // kļūdu nekešo
    return (data ?? []) as Sticker[];
  },
  ["public-stickers"],
  { revalidate: STICKER_CACHE_S },
);

export async function getAllStickers(): Promise<Sticker[]> {
  try {
    return await cachedStickers();
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return [];
  }
}

export async function getMyStickerIds(): Promise<string[]> {
  const { sb, user } = await getSession();
  if (!user) return [];
  const { data } = await sb.from("user_stickers").select("sticker_id").eq("user_id", user.id);
  return (data ?? []).map((r) => r.sticker_id as string);
}

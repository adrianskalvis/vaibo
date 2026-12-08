import "server-only";
import { getSession } from "@/lib/data/me";
import { gifsById } from "@/lib/giphy";
import { attachmentsById, type Attachment } from "@/lib/files/attachment";
import type { Gif } from "@/lib/gif";
import type { Sticker } from "@/lib/types";

export interface ChatAuthor {
  username: string;
  avatar_url: string | null;
  is_plus: boolean;
}

export interface ChatMessage {
  id: string;
  channel_id: string;
  author_id: string;
  body: string | null;
  sticker_id: string | null;
  gif_id: string | null;
  attachment_id: string | null;
  reply_to: string | null;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
}

export interface ChatReaction {
  message_id: string;
  user_id: string;
  sticker_id: string;
}

export interface ChatEmojiReaction {
  id: string;
  message_id: string;
  user_id: string;
  emoji: string;
}

const PAGE = 60;

export async function getChatData(channelId: string) {
  const { sb } = await getSession();
  const { data: rows, error } = await sb
    .from("messages")
    .select("id, channel_id, author_id, body, sticker_id, gif_id, attachment_id, reply_to, created_at, edited_at, deleted_at, profiles(username, avatar_url, plus_until)")
    .eq("channel_id", channelId)
    .order("created_at", { ascending: false })
    .limit(PAGE);
  if (error) console.error("getChatData", error.message);

  const now = Date.now();
  const authors: Record<string, ChatAuthor> = {};
  const messages: ChatMessage[] = (rows ?? [])
    .map((row) => {
      const p = row.profiles as unknown as { username: string; avatar_url: string | null; plus_until: string | null } | null;
      if (p) {
        authors[row.author_id] = {
          username: p.username,
          avatar_url: p.avatar_url,
          is_plus: Boolean(p.plus_until && new Date(p.plus_until).getTime() > now),
        };
      }
      const { profiles: _ignored, ...message } = row;
      void _ignored;
      return message as ChatMessage;
    })
    .reverse();

  const ids = messages.map((m) => m.id);
  const [{ data: reactions }, { data: emojiReactions, error: emojiError }, gifs, attachments] = ids.length
    ? await Promise.all([
        sb.from("message_reactions").select("message_id, user_id, sticker_id").in("message_id", ids),
        sb.from("emoji_reactions").select("id, message_id, user_id, emoji").in("message_id", ids).order("created_at"),
        gifsById(sb, messages.map((m) => m.gif_id)),
        attachmentsById(sb, messages.filter((m) => !m.deleted_at).map((m) => m.attachment_id)),
      ])
    : [{ data: [] as ChatReaction[] }, { data: [] as ChatEmojiReaction[], error: null }, {} as Record<string, Gif>, {} as Record<string, Attachment>];
  if (emojiError) console.error("getChatData emoji", emojiError.message);

  return {
    messages,
    authors,
    reactions: (reactions ?? []) as ChatReaction[],
    emojiReactions: (emojiReactions ?? []) as ChatEmojiReaction[],
    gifs,
    attachments,
  };
}

export async function getAllStickers(): Promise<Sticker[]> {
  const { sb } = await getSession();
  // Skats, lai katalogu redz arī viesis (sākumlapa). Tabula stickers viesim ir slēgta.
  const { data, error } = await sb.from("public_stickers").select("id, slug, name, rarity, animated, plus_only, image_path").order("slug");
  if (error) console.error("getAllStickers", error.message);
  return (data ?? []) as Sticker[];
}

export async function getMyStickerIds(): Promise<string[]> {
  const { sb, user } = await getSession();
  if (!user) return [];
  const { data } = await sb.from("user_stickers").select("sticker_id").eq("user_id", user.id);
  return (data ?? []).map((r) => r.sticker_id as string);
}

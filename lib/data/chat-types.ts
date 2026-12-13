// Čata tipi, ko lieto gan serveris (lib/data/chat.ts), gan pārlūks (ChatView).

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
  forwarded_from: string | null;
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

export const MESSAGE_COLUMNS = "id, channel_id, author_id, body, sticker_id, gif_id, attachment_id, reply_to, forwarded_from, created_at, edited_at, deleted_at";

// Tik pēdējo ziņu attēli lādējas uzreiz un ar augstu prioritāti: čats atveras apakšā, un tās ir pirmajā ekrānā (punkts 34).
export const EAGER_TAIL = 6;

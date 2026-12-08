export const CLUB_COLORS = ["zale", "kirsis", "saule", "debess", "plume"] as const;
export type ClubColor = (typeof CLUB_COLORS)[number];

export const INTERESTS = [
  { slug: "web", label: "Web", color: "debess" },
  { slug: "speles", label: "Spēles", color: "kirsis" },
  { slug: "boti", label: "Boti", color: "plume" },
  { slug: "python", label: "Python", color: "saule" },
  { slug: "dzelzi", label: "Dzelži", color: "zale" },
] as const satisfies ReadonlyArray<{ slug: string; label: string; color: ClubColor }>;
export type Interest = (typeof INTERESTS)[number]["slug"];

export type Visibility = "public" | "private";

export interface Club {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  color: ClubColor;
  visibility: Visibility;
  interests: string[];
  is_main: boolean;
  // "class": klase ar skolotājiem (administratori) un kanālu "uzdevumi" (migrācija v22).
  kind: ClubKind;
  member_count?: number;
}

export type ClubKind = "group" | "class";

export interface Channel {
  id: string;
  club_id: string;
  kind: "chat" | "forum" | "assignments";
  slug: string;
  name: string;
  position: number;
}

export interface Profile {
  id: string;
  username: string;
  avatar_url: string | null;
  xp: number;
  streak: number;
  last_quest_date: string | null;
  is_global_admin: boolean;
  plus_until: string | null;
  interests: string[];
  onboarded_at: string | null;
  cover_bg: CoverBg;
  bio: string | null;
  theme: "dark" | "light";
  discord_id: string | null;
}

export const COVER_BGS = ["nakts", "zale", "kirsis", "saule", "debess", "plume", "oglis"] as const;
export type CoverBg = (typeof COVER_BGS)[number];

export interface Sticker {
  id: string;
  slug: string;
  name: string;
  rarity: "parasta" | "reta" | "holo";
  animated: boolean;
  plus_only: boolean;
  image_path: string;
}

export interface PlacedSticker {
  id?: string;
  sticker_id: string;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  z: number;
}

export interface EventRow {
  id: string;
  club_id: string;
  club_slug: string;
  club_name: string;
  club_color: ClubColor;
  title: string;
  description: string | null;
  location: string | null;
  starts_at: string;
  opens_at: string;
  seats: number;
  taken: number;
  free: number;
  waitlist: number;
}

export interface PostRow {
  id: string;
  club_id: string;
  club_slug: string;
  club_name: string;
  club_color: ClubColor;
  title: string;
  body: string;
  tags: string[];
  score: number;
  author: string;
  reply_count: number;
  created_at: string;
}

export interface Message {
  id: string;
  channel_id: string;
  author_id: string;
  body: string | null;
  sticker_id: string | null;
  reply_to: string | null;
  created_at: string;
  edited_at: string | null;
  deleted_at: string | null;
}

export interface Reaction {
  message_id: string;
  user_id: string;
  sticker_id: string;
}

export interface Prize {
  id: string;
  title: string;
  description: string | null;
  image_url: string | null;
  xp_cost: number;
  stock: number;
  plus_only: boolean;
}

export interface ActionResult<T = null> {
  ok: boolean;
  data?: T;
  error?: string;
}

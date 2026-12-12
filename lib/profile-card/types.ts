import type { CoverItem, StickerArt } from "@/lib/stickers";
import type { CoverBg } from "@/lib/types";

// Profila kartītes dati (BACKLOG punkts 25). Bez "server-only": tos lieto arī pārlūka komponentes.
export type CardRelation = "none" | "pending_out" | "pending_in" | "friends" | "blocked";

export interface CardClub {
  name: string;
  role: "admin" | "member" | null;
  isClass: boolean;
}

export interface CardPerson {
  id: string;
  username: string;
  avatar_url: string | null;
}

export interface CardShip {
  id: string;
  title: string;
  repo_url: string;
  demo_url: string | null;
}

// 1. solis: mazā kartīte pie klikšķa vietas.
export interface ProfileCardData {
  id: string;
  username: string;
  avatarUrl: string | null;
  bio: string | null;
  isPlus: boolean;
  isAdmin: boolean;
  level: number;
  joinedAt: string;
  isMe: boolean;
  relation: CardRelation;
  club: CardClub | null;
  badges: StickerArt[];
}

// 2. solis: vidējais logs ar vāku, projektiem, spēlēm un draugiem.
export interface ProfileDetailData extends ProfileCardData {
  coverBg: CoverBg;
  cover: CoverItem[];
  stickerCount: number;
  friendCount: number;
  ships: CardShip[];
  friends: CardPerson[];
}

export const BADGE_LIMIT = 4;
export const FRIENDS_PREVIEW = 12;
export const SHIPS_PREVIEW = 6;
export const USERNAME_MAX = 32;

const RARITY_ORDER = { holo: 0, reta: 1, parasta: 2 } as const;

// Nozīmītes ir retākās uzlīmes: holo, tad retās, tad pirmās nopelnītās.
export function pickBadges(owned: StickerArt[], limit = BADGE_LIMIT): StickerArt[] {
  return owned
    .map((s, i) => ({ s, i }))
    .sort((a, b) => RARITY_ORDER[a.s.rarity ?? "parasta"] - RARITY_ORDER[b.s.rarity ?? "parasta"] || a.i - b.i)
    .slice(0, limit)
    .map(({ s }) => s);
}

export function roleLabel(club: CardClub | null): string | null {
  if (!club?.role) return null;
  if (club.role === "admin") return club.isClass ? "Skolotājs" : "Kapteinis";
  return club.isClass ? "Skolēns" : "Biedrs";
}

// Klikšķis ar Cmd, Ctrl, Shift, Alt vai vidējo pogu atver pilno lapu kā parastu saiti.
export function isPlainClick(e: { button: number; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean }): boolean {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;
}

export interface Rect {
  top: number;
  left: number;
  right: number;
  bottom: number;
}

export const CARD_WIDTH = 320;
const GAP = 8;
const EDGE = 12;

// Kartītes vieta pie klikšķa: pa labi no elementa, ja neietilpst, pa kreisi. Vienmēr ekrānā.
export function placeCard(anchor: Rect, viewport: { width: number; height: number }, cardHeight: number): { top: number; left: number } {
  const fitsRight = anchor.right + GAP + CARD_WIDTH <= viewport.width - EDGE;
  const rawLeft = fitsRight ? anchor.right + GAP : anchor.left - GAP - CARD_WIDTH;
  const left = Math.min(Math.max(EDGE, rawLeft), Math.max(EDGE, viewport.width - EDGE - CARD_WIDTH));
  const top = Math.min(Math.max(EDGE, anchor.top), Math.max(EDGE, viewport.height - EDGE - cardHeight));
  return { top, left };
}

const MONTHS_GENITIVE = ["janvāra", "februāra", "marta", "aprīļa", "maija", "jūnija", "jūlija", "augusta", "septembra", "oktobra", "novembra", "decembra"];
const RIGA_YEAR_MONTH = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Riga", year: "numeric", month: "numeric" });

// "Vaibo kopš 2026. gada novembra". Mēneša vārdu neņem no Intl: Node un pārlūka ICU to raksta citādi,
// un serveris ar pārlūku zīmēja atšķirīgu tekstu (hidratācijas kļūda, atrasta 13.12.).
export function joinedLabel(iso: string): string {
  const parts = RIGA_YEAR_MONTH.formatToParts(new Date(iso));
  const year = parts.find((p) => p.type === "year")?.value ?? "";
  const month = Number(parts.find((p) => p.type === "month")?.value ?? "1");
  return `Vaibo kopš ${year}. gada ${MONTHS_GENITIVE[month - 1]}`;
}

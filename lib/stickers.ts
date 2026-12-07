import { hashOf } from "@/lib/cx";

// Bez "use client": servera lapas arī sauc stickerSrc (profila uzlīmju saraksts).
export interface StickerArt {
  slug: string;
  name: string;
  rarity?: "parasta" | "reta" | "holo";
  image_path?: string;
}

// Katra uzlīme nedaudz sagriezta, katra citādi (no sluga).
export function tiltFor(slug: string) {
  return (hashOf(slug) % 17) - 8;
}

export function stickerSrc(s: StickerArt) {
  return s.image_path ?? `/stickers/${s.slug}.svg`;
}

export interface CoverItem {
  sticker_id: string;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  z: number;
  art: StickerArt;
}

// Jaunas uzlīmes nokrīt netālu no centra, katra nedaudz citur (procentos no vāka).
const SPOTS: Array<[number, number]> = [
  [50, 50],
  [30, 35],
  [70, 62],
  [28, 70],
  [72, 30],
  [50, 25],
];

export function defaultPlacement(art: StickerArt, index: number): Omit<CoverItem, "sticker_id"> {
  const [x, y] = SPOTS[index % SPOTS.length];
  return { x, y, rotation: tiltFor(art.slug), scale: 1, z: index, art };
}

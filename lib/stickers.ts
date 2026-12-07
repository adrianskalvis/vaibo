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

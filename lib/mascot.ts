// Vaibiņa noskaņas un vietas (BACKLOG punkts 33, Adriana lēmums 08.12. 09:46).
export const MASCOT_FILES = {
  pamats: "pamats.svg",
  mirklis: "mirklis.svg",
  sveiks: "sveiks.svg",
  muzika: "muzika.svg",
  ups: "ups.svg",
  kapuce: "kapuce.svg",
} as const;

export type MascotMood = keyof typeof MASCOT_FILES;

export const MASCOT_MIN_PX = 96;
export const MASCOT_MAX_PX = 200;

// Izmērs vienmēr no 96 līdz 200 px, lai maskots nekad nekļūst par sīku ikonu vai fonu.
export function mascotSize(size: number): number {
  if (!Number.isFinite(size)) return MASCOT_MIN_PX;
  return Math.round(Math.min(MASCOT_MAX_PX, Math.max(MASCOT_MIN_PX, size)));
}

export function isMascotMood(value: unknown): value is MascotMood {
  return typeof value === "string" && Object.hasOwn(MASCOT_FILES, value);
}

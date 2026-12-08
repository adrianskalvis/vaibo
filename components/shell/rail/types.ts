import type { ClubColor } from "@/lib/types";

// Tas, ko grupu josla zina par grupu. Nāk no getMyClubs serverī.
export interface RailClub {
  id: string;
  slug: string;
  name: string;
  color: ClubColor;
  locked: boolean;
}

export const COLOR_NAMES: Record<ClubColor, string> = {
  zale: "Zāle",
  kirsis: "Ķirsis",
  saule: "Saule",
  debess: "Debess",
  plume: "Plūme",
};

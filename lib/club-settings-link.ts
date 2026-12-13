import type { ClubView } from "@/lib/data/clubs";

// Kanāls "iestatījumi": kapteinim pārvaldība, biedram poga "Iziet no grupas".
// Galvenajā grupā parastam biedram nav ko darīt, no tās iziet nevar.
export function showClubSettings(club: Pick<ClubView, "canManage" | "isMember" | "is_main">): boolean {
  return club.canManage || (club.isMember && !club.is_main);
}

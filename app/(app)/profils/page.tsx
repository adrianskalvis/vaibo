import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ProfileStudio } from "@/components/profile/ProfileStudio";
import { getMe } from "@/lib/data/me";
import { getOwnedStickers } from "@/lib/data/profile";
import { getProfileCard } from "@/lib/data/profile-card";
import type { ProfileDetailData } from "@/lib/profile-card/types";

export const metadata: Metadata = { title: "Profila labošana" };

// Sava profila labošana pilnā ekrānā ar priekšskatījumu "Dators / Telefons" (BACKLOG punkts 25).
export default async function ProfileStudioPage() {
  const me = await getMe();
  if (!me) redirect("/ienakt");
  const [detail, owned] = await Promise.all([
    getProfileCard(me.profile.username, { clubId: null, detail: true }),
    getOwnedStickers(me.id),
  ]);
  if (!detail) notFound();
  return (
    <ProfileStudio
      initial={detail as ProfileDetailData}
      owned={owned.map((s) => ({ id: s.id, slug: s.slug, name: s.name, rarity: s.rarity, image_path: s.image_path }))}
      isPlus={me.isPlus}
    />
  );
}

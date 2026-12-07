import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Onboarding } from "@/components/onboarding/Onboarding";
import { getMe, getSession } from "@/lib/data/me";
import { landingPath } from "@/lib/data/landing";
import { getPublicClubs } from "@/lib/data/clubs";
import { getAllStickers } from "@/lib/data/chat";

export const metadata: Metadata = { title: "Sākums" };

// 60 sekunžu plūsma: intereses, grupas, pirmā uzlīme uz vāka.
export default async function OnboardingPage() {
  const me = await getMe();
  if (!me) redirect("/ienakt");
  if (me.profile.onboarded_at) redirect(await landingPath((await getSession()).sb, me.id));
  const [clubs, stickers] = await Promise.all([getPublicClubs(), getAllStickers()]);
  const first = stickers.find((s) => s.slug === "zibens");
  return (
    <Onboarding
      username={me.profile.username}
      clubs={clubs
        .filter((c) => !c.is_main && c.visibility === "public")
        .map((c) => ({ id: c.id, slug: c.slug, name: c.name, description: c.description, color: c.color, interests: c.interests ?? [], member_count: c.member_count }))}
      firstSticker={first ? { id: first.id, slug: first.slug, name: first.name, rarity: first.rarity, image_path: first.image_path } : null}
    />
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { ServerRail } from "@/components/shell/ServerRail";
import { MobileBar } from "@/components/shell/MobileBar";
import { MobileRail } from "@/components/shell/rail/MobileRail";
import { OnlinePresence } from "@/components/presence/OnlinePresence";
import { LazySearchPalette } from "@/components/search/LazySearchPalette";
import { ProfileCardProvider } from "@/components/profile/ProfileCardProvider";
import type { RailClub } from "@/components/shell/rail/types";
import { getMainClubSlug, getMyClubs } from "@/lib/data/clubs";
import { getMe } from "@/lib/data/me";
import { getRailLayout } from "@/lib/data/rail";
import { normalize } from "@/lib/rail/layout";

// Lietotnes rāmis kā Discord: grupu josla pa kreisi, saturs vidū.
// /ienakt lapas ir ārpus šīs grupas, tāpēc pāradresācija uz plūsmu neveido cilpu.
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const [me, clubs, savedRail, mainSlug] = await Promise.all([getMe(), getMyClubs(), getRailLayout(), getMainClubSlug()]);
  const forumHref = `/g/${mainSlug}/forums`;

  if (me && !me.profile.onboarded_at) redirect("/ienakt/sakums");

  // Grupu josla un telefona saraksts rāda lietotāja kārtību un mapes (BACKLOG punkts 8).
  const railClubs: RailClub[] = clubs.map((c) => ({
    id: c.id,
    slug: c.slug,
    name: c.name,
    color: c.color,
    locked: c.visibility === "private",
  }));
  const railLayout = normalize(savedRail, railClubs.map((c) => c.id));
  const groupsPanel = (
    <ul className="space-y-1 pb-4">
      {railClubs.length > 0 && <MobileRail key={railClubs.map((c) => c.id).join()} clubs={railClubs} initial={railLayout} />}
      <li>
        <Link href="/atklat" className="flex min-h-14 items-center gap-3 rounded-[12px] px-2 font-semibold text-muted hover:bg-raised">
          Atrast vēl grupas
        </Link>
      </li>
      {[
        { href: "/compilo", label: "Vaibo Compilo" },
        ...(me ? [{ href: "/draugi", label: "Draugi" }, { href: "/saglabatas", label: "Saglabātās" }] : []),
        { href: "/balvas", label: "Balvas" },
        { href: "/vaibo-plus", label: "Vaibo+" },
        ...(me?.profile.is_global_admin ? [{ href: "/admin", label: "Administrēšana" }] : []),
      ].map((l) => (
        <li key={l.href}>
          <Link href={l.href} className="flex min-h-14 items-center gap-3 rounded-[12px] px-2 font-semibold text-muted hover:bg-raised">
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  );

  // Klātbūtne (kas tiešsaistē) un Cmd+K meklēšana ir visā lietotnē.
  return (
    <OnlinePresence meId={me?.id ?? null}>
      <ProfileCardProvider>
        <div className="flex h-dvh overflow-hidden">
        <div className="hidden shrink-0 md:block">
          <ServerRail clubs={railClubs} layout={railLayout} guest={!me} username={me?.profile.username} isAdmin={me?.profile.is_global_admin} forumHref={forumHref} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">{children}</div>
        <MobileBar forumHref={forumHref} profileHref={me ? `/u/${me.profile.username}` : "/ienakt"} groupsPanel={groupsPanel} />
      </div>
        <LazySearchPalette />
      </ProfileCardProvider>
    </OnlinePresence>
  );
}

import { notFound } from "next/navigation";
import { Globe, LockSimple } from "@phosphor-icons/react/dist/ssr";
import { ChannelList } from "@/components/shell/ChannelList";
import { MembersBar } from "@/components/club/MembersBar";
import { ProfileClubScope } from "@/components/profile/ProfileCardProvider";
import { JoinButton } from "@/components/club/JoinButton";
import { BodyAccent } from "@/components/club/BodyAccent";
import { getChannels, getClub, getClubBase, getMembers } from "@/lib/data/clubs";
import { getMe } from "@/lib/data/me";
import { getForumHref } from "@/lib/data/forum";
import { showClubSettings } from "@/lib/club-settings-link";

// Grupa: kanālu josla, saturs, biedru josla. Grupas krāsa iekrāso aktīvās vietas.
export default async function ClubLayout({ children, params }: LayoutProps<"/g/[slug]">) {
  const { slug } = await params;
  const base = await getClubBase(slug);
  if (!base) notFound();
  // Kanāli, biedri un tiesības vienā vilnī: visiem vajag tikai grupas id.
  const [club, channels, members, me, forumHref] = await Promise.all([
    getClub(slug),
    getChannels(base.id),
    getMembers(base.id),
    getMe(),
    getForumHref(base),
  ]);
  if (!club) notFound();

  return (
    <ProfileClubScope clubId={club.id}>
    <div data-color={club.color} className="flex min-h-0 flex-1">
      <BodyAccent color={club.color} />
      <aside className="hidden w-60 shrink-0 flex-col bg-surface md:flex">
        <div className="border-b border-line/50 px-4 py-3.5">
          <p className="flex items-center gap-1.5 truncate font-display text-[17px] font-bold">
            <span className="size-2.5 shrink-0 rounded-full bg-accent" aria-hidden />
            {club.name}
          </p>
          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
            {club.visibility === "private" ? <LockSimple weight="fill" size={12} /> : <Globe weight="fill" size={12} />}
            {club.kind === "class" ? "Klase" : club.visibility === "private" ? "Privāta" : "Publiska"}, {club.member_count} biedri
          </p>
        </div>
        <nav aria-label="Kanāli" className="flex-1 overflow-y-auto p-2 thin-scroll">
          {club.canRead && <ChannelList clubSlug={club.slug} channels={channels} forumHref={forumHref} showSettings={showClubSettings(club)} />}
        </nav>
        {me && !club.isMember && club.canRead && (
          <div className="border-t border-line/50 p-3">
            <JoinButton clubId={club.id} isPrivate={club.visibility === "private"} hasRequested={club.hasRequested} className="[&>button]:w-full" />
          </div>
        )}
      </aside>
      <main className="flex min-w-0 flex-1 flex-col overflow-y-auto">{children}</main>
      {club.canRead && (
        <aside aria-label="Biedri" className="hidden w-60 shrink-0 overflow-y-auto bg-surface thin-scroll xl:block">
          <MembersBar clubId={club.id} members={members} meId={me?.id ?? null} isClass={club.kind === "class"} />
        </aside>
      )}
    </div>
    </ProfileClubScope>
  );
}

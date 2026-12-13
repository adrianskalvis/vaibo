import { CalendarDots, ChatsCircle, ClipboardText, GearSix, Hash, RocketLaunch } from "@phosphor-icons/react/dist/ssr";
import { StatusSlot } from "@/components/shell/StatusSlot";
import { MobileChannels } from "@/components/club/MobileChannels";
import type { Channel } from "@/lib/types";
import type { ClubView } from "@/lib/data/clubs";
import { getForumHref } from "@/lib/data/forum";
import { showClubSettings } from "@/lib/club-settings-link";

const icons = { cats: Hash, forums: ChatsCircle, pasakumi: CalendarDots, projekti: RocketLaunch, uzdevumi: ClipboardText, iestatijumi: GearSix } as const;

interface ClubHeaderProps {
  club: ClubView;
  channels: Channel[];
  kanals: string;
  title: string;
  subtitle?: string;
}

// Kanāla galvene. 390 px: kanāli atveras kā Sheet no apakšas.
export async function ClubHeader({ club, channels, kanals, title, subtitle }: ClubHeaderProps) {
  const forumHref = club.canRead ? await getForumHref(club) : undefined;
  const Icon = icons[kanals as keyof typeof icons] ?? Hash;
  return (
    <header className="sticky top-0 z-30 flex min-h-14 items-center gap-2 border-b border-line/50 bg-glass px-3 backdrop-blur-xl md:px-4">
      <MobileChannels club={{ slug: club.slug, name: club.name, color: club.color }} channels={club.canRead ? channels : []} forumHref={forumHref} showSettings={showClubSettings(club)}>
        <Icon weight="fill" size={20} className="shrink-0 text-accent-ink" aria-hidden />
        <span className="shrink-0 font-display text-[17px] font-bold">{title}</span>
      </MobileChannels>
      {subtitle && <span className="hidden truncate text-sm text-muted lg:inline">{subtitle}</span>}
      <span className="flex-1" />
      <StatusSlot />
    </header>
  );
}

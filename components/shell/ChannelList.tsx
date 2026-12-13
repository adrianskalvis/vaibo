"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDots, ChatsCircle, ClipboardText, GearSix, Hash, RocketLaunch } from "@phosphor-icons/react";
import type { Channel } from "@/lib/types";
import { cx } from "@/lib/cx";

export const VIRTUAL_CHANNELS = [
  { slug: "pasakumi", name: "pasākumi", icon: "event" },
  { slug: "projekti", name: "projekti", icon: "ship" },
] as const;

const icons = { chat: Hash, forum: ChatsCircle, assignments: ClipboardText, event: CalendarDots, ship: RocketLaunch, settings: GearSix };

// Grupas iestatījumi (punkts 30): tikai kapteinim, skolotājam un globālajam administratoram.
const SETTINGS_ITEM: ChannelItem = { slug: "iestatijumi", name: "iestatījumi", icon: "settings" };

interface ChannelItem {
  slug: string;
  name: string;
  icon: string;
  href?: string;
}

// Forums ir tikai galvenajā grupā (punkts 29). Pārējām grupām "forums" ved uz galveno forumu ar grupas birku.
export function channelItems(channels: Channel[], forumHref?: string): ChannelItem[] {
  const own: ChannelItem[] = channels.map((c) => ({ slug: c.slug, name: c.name, icon: c.kind as string }));
  const hasForum = channels.some((c) => c.kind === "forum");
  const forum: ChannelItem[] = !hasForum && forumHref ? [{ slug: "forums", name: "forums", icon: "forum", href: forumHref }] : [];
  return [...own.slice(0, 1), ...forum, ...own.slice(1), ...VIRTUAL_CHANNELS];
}

interface ChannelListProps {
  clubSlug: string;
  channels: Channel[];
  forumHref?: string;
  onNavigate?: () => void;
  showSettings?: boolean;
}

// Grupas kanāli: #čats, forums, pasākumi, projekti. Aktīvais ir grupas krāsā.
export function ChannelList({ clubSlug, channels, forumHref, onNavigate, showSettings = false }: ChannelListProps) {
  const pathname = usePathname();
  // Skolēnu SQL darbi (/g/<klase>/sql) pieder pie kanāla "uzdevumi".
  const segment = pathname.split("/")[3];
  const active = segment === "sql" ? "uzdevumi" : segment;
  return (
    <ul className="space-y-0.5">
      {[...channelItems(channels, forumHref), ...(showSettings ? [SETTINGS_ITEM] : [])].map((item) => {
        const Icon = icons[item.icon as keyof typeof icons];
        const isActive = !item.href && item.slug === active;
        return (
          <li key={item.slug}>
            <Link
              href={item.href ?? `/g/${clubSlug}/${item.slug}`}
              onClick={onNavigate}
              aria-current={isActive ? "page" : undefined}
              className={cx(
                "flex min-h-11 items-center gap-2.5 rounded-[8px] px-2.5 text-[15px] font-medium transition-colors",
                isActive ? "bg-raised text-text" : "text-muted hover:bg-raised/60 hover:text-text",
              )}
            >
              <Icon weight="fill" size={20} className={isActive ? "text-accent-ink" : ""} aria-hidden />
              {item.name}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

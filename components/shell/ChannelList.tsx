"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDots, ChatsCircle, ClipboardText, Hash, RocketLaunch } from "@phosphor-icons/react";
import type { Channel } from "@/lib/types";
import { cx } from "@/lib/cx";

export const VIRTUAL_CHANNELS = [
  { slug: "pasakumi", name: "pasākumi", icon: "event" },
  { slug: "projekti", name: "projekti", icon: "ship" },
] as const;

const icons = { chat: Hash, forum: ChatsCircle, assignments: ClipboardText, event: CalendarDots, ship: RocketLaunch };

export function channelItems(channels: Channel[]) {
  return [...channels.map((c) => ({ slug: c.slug, name: c.name, icon: c.kind as string })), ...VIRTUAL_CHANNELS];
}

// Grupas kanāli: #čats, #forums, pasākumi, projekti. Aktīvais ir grupas krāsā.
export function ChannelList({ clubSlug, channels, onNavigate }: { clubSlug: string; channels: Channel[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = pathname.split("/")[3];
  return (
    <ul className="space-y-0.5">
      {channelItems(channels).map((item) => {
        const Icon = icons[item.icon as keyof typeof icons];
        const isActive = item.slug === active;
        return (
          <li key={item.slug}>
            <Link
              href={`/g/${clubSlug}/${item.slug}`}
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

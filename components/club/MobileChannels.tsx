"use client";

import { useState, type ReactNode } from "react";
import { CaretDown } from "@phosphor-icons/react";
import { Sheet } from "@/components/ui/Sheet";
import { ChannelList } from "@/components/shell/ChannelList";
import type { Channel, ClubColor } from "@/lib/types";

interface MobileChannelsProps {
  club: { slug: string; name: string; color: ClubColor };
  channels: Channel[];
  forumHref?: string;
  showSettings?: boolean;
  children: ReactNode;
}

// Platā ekrānā tikai virsraksts. Šaurā: poga, kas atver kanālus no apakšas.
export function MobileChannels({ club, channels, forumHref, showSettings = false, children }: MobileChannelsProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <div className="hidden min-w-0 items-center gap-2 md:flex">{children}</div>
      <button
        onClick={() => setOpen(true)}
        className="flex min-h-11 min-w-0 items-center gap-2 rounded-[12px] pr-2 md:hidden"
        aria-label={`${club.name}: kanāli`}
      >
        {children}
        <CaretDown size={16} weight="bold" className="shrink-0 text-muted" aria-hidden />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={club.name}>
        <div data-color={club.color} className="pb-4">
          <ChannelList clubSlug={club.slug} channels={channels} forumHref={forumHref} showSettings={showSettings} onNavigate={() => setOpen(false)} />
        </div>
      </Sheet>
    </>
  );
}

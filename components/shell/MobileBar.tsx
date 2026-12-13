"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { CalendarCheck, ChatsCircle, Compass, MagnifyingGlass, SquaresFour, UserCircle } from "@phosphor-icons/react";
import { OPEN_SEARCH_EVENT } from "@/lib/search-event";
import { Sheet } from "@/components/ui/Sheet";
import { cx } from "@/lib/cx";
import { usePrefetchAfterLoad } from "@/components/shell/usePrefetchAfterLoad";

interface MobileBarProps {
  profileHref: string;
  forumHref: string;
  // Grupas un kanāli, ko rāda Sheet no apakšas.
  groupsPanel: ReactNode;
}

// 390 px: apakšējā josla ar 6 vietām. "Grupas" atver kanālus kā Sheet no apakšas.
export function MobileBar({ profileHref, forumHref, groupsPanel }: MobileBarProps) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  usePrefetchAfterLoad(forumHref);

  const item = "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[11px] font-medium";
  const tone = (active: boolean) => (active ? "text-text" : "text-muted");

  return (
    <>
      <nav
        aria-label="Galvenā"
        className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line/60 bg-glass pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      >
        <button onClick={() => setOpen(true)} className={cx(item, tone(pathname.startsWith("/g/")))}>
          <SquaresFour weight="fill" size={24} aria-hidden />
          Grupas
        </button>
        <Link href={forumHref} prefetch={false} className={cx(item, tone(pathname.startsWith(forumHref)))}>
          <ChatsCircle weight="fill" size={24} aria-hidden />
          Forums
        </Link>
        <Link href="/atklat" className={cx(item, tone(pathname.startsWith("/atklat")))}>
          <Compass weight="fill" size={24} aria-hidden />
          Atrast
        </Link>
        <button onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH_EVENT))} className={cx(item, "text-muted")}>
          <MagnifyingGlass weight="bold" size={24} aria-hidden />
          Meklēt
        </button>
        <Link href="/mani-pasakumi" className={cx(item, tone(pathname.startsWith("/mani-pasakumi")))}>
          <CalendarCheck weight="fill" size={24} aria-hidden />
          Pasākumi
        </Link>
        <Link href={profileHref} className={cx(item, tone(pathname.startsWith("/u/") || pathname === "/ienakt"))}>
          <UserCircle weight="fill" size={24} aria-hidden />
          Profils
        </Link>
      </nav>
      <Sheet open={open} onClose={() => setOpen(false)} title="Grupas un kanāli">
        <div onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>{groupsPanel}</div>
      </Sheet>
    </>
  );
}

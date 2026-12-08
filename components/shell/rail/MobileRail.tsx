"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowsDownUp, CaretDown, FolderSimple } from "@phosphor-icons/react";
import { ClubIcon } from "@/components/shell/ClubIcon";
import { cx } from "@/lib/cx";
import { updateFolder, type RailLayout } from "@/lib/rail/layout";
import { RailOrganizer } from "./RailOrganizer";
import type { RailClub } from "./types";
import { useRailLayout } from "./useRailLayout";

interface MobileRailProps {
  clubs: RailClub[];
  initial: RailLayout;
}

const row = "flex min-h-14 items-center gap-3 rounded-[12px] px-2 hover:bg-raised";

// Telefonā grupas ir saraksts logā "Grupas un kanāli". Tā pati secība un mapes kā datora joslā.
// Pirksts sarakstu ritina, tāpēc kārtošana ir logā "Grupu secība joslā".
export function MobileRail({ clubs, initial }: MobileRailProps) {
  const { layout, persist, error } = useRailLayout(initial);
  const [organizerOpen, setOrganizerOpen] = useState(false);
  const byId = useMemo(() => new Map(clubs.map((c) => [c.id, c])), [clubs]);

  const clubLink = (club: RailClub) => (
    <li key={club.id}>
      <Link href={`/g/${club.slug}/cats`} className={row}>
        <ClubIcon name={club.name} color={club.color} size={40} locked={club.locked} />
        <span className="font-semibold">{club.name}</span>
      </Link>
    </li>
  );

  return (
    <>
      {layout.items.map((item) => {
        if (item.t === "club") {
          const club = byId.get(item.id);
          return club ? clubLink(club) : null;
        }
        const members = item.clubs.map((id) => byId.get(id)).filter((c): c is RailClub => Boolean(c));
        return (
          <li key={item.id} data-color={item.color} className="rounded-[20px] bg-raised/60">
            <button
              type="button"
              onClick={() => persist(updateFolder(layout, item.id, { open: !item.open }))}
              aria-expanded={item.open}
              className={cx(row, "w-full text-left")}
            >
              <span className="grid size-10 place-items-center text-accent-ink">
                <FolderSimple weight="fill" size={24} aria-hidden />
              </span>
              <span className="flex-1 font-semibold">{item.name}</span>
              <span className="text-sm text-muted">{members.length}</span>
              <CaretDown weight="bold" size={16} className={cx("text-muted transition-transform", item.open && "rotate-180")} aria-hidden />
            </button>
            {item.open && <ul className="space-y-1 pb-2 pl-3">{members.map(clubLink)}</ul>}
          </li>
        );
      })}
      <li>
        <button type="button" onClick={() => setOrganizerOpen(true)} className={cx(row, "w-full font-semibold text-muted")}>
          <span className="grid size-10 place-items-center">
            <ArrowsDownUp weight="bold" size={22} aria-hidden />
          </span>
          Kārtot grupas
        </button>
      </li>
      {error && (
        <li role="alert" className="px-2 text-sm text-[var(--kirsis-ink)]">
          {error}
        </li>
      )}
      <RailOrganizer open={organizerOpen} onClose={() => setOrganizerOpen(false)} layout={layout} byId={byId} onChange={persist} />
    </>
  );
}

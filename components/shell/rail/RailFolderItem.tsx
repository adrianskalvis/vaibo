"use client";

import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { FolderSimple } from "@phosphor-icons/react";
import { ClubIcon } from "@/components/shell/ClubIcon";
import { RailLink } from "@/components/shell/RailLink";
import { cx } from "@/lib/cx";
import { plural } from "@/lib/format";
import type { RailFolder } from "@/lib/rail/layout";
import type { RailClub } from "./types";

const PREVIEW_COUNT = 4;
export const RAIL_SPRING = { type: "spring", stiffness: 520, damping: 40 } as const;

interface RailFolderItemProps {
  folder: RailFolder;
  members: RailClub[];
  draggingId: string | null;
  onToggle: () => void;
}

export function folderLabel(folder: RailFolder, count: number) {
  return `Mape ${folder.name}, ${count} ${plural(count, "grupa", "grupas")}`;
}

// Mape grupu joslā kā Discord: aizvērta ir viens kvadrāts ar 4 mazām ikonām,
// atvērta ir krāsaina kapsula ar mapes zīmi augšā un grupām zem tās.
export function RailFolderItem({ folder, members, draggingId, onToggle }: RailFolderItemProps) {
  const pathname = usePathname();
  const active = members.some((c) => pathname === `/g/${c.slug}` || pathname.startsWith(`/g/${c.slug}/`));
  const showPill = active && !folder.open;

  return (
    <motion.li
      layout
      transition={RAIL_SPRING}
      data-color={folder.color}
      className={cx("group/folder relative flex w-full flex-col items-center", draggingId === folder.id && "opacity-40")}
    >
      {folder.open && (
        <span className="pointer-events-none absolute inset-y-0 left-1/2 w-14 -translate-x-1/2 rounded-[20px] bg-raised" aria-hidden />
      )}
      <div
        data-rail-id={folder.id}
        data-rail-kind="folder"
        data-rail-open={String(folder.open)}
        className="relative flex w-full justify-center"
      >
        <span
          className={cx(
            "absolute top-1/2 left-0 w-1 -translate-y-1/2 rounded-r-full bg-text transition-[height] duration-200",
            showPill ? "h-9" : "h-0 group-hover/folder:h-4",
          )}
          aria-hidden
        />
        <button
          type="button"
          onClick={onToggle}
          aria-expanded={folder.open}
          aria-label={folderLabel(folder, members.length)}
          title={folder.name}
          className={cx(
            "grid size-12 place-items-center transition-[border-radius,background-color] duration-200",
            folder.open ? "rounded-[20px] text-accent-ink" : "rounded-[20px] bg-raised hover:rounded-[14px] light:bg-text",
          )}
        >
          {folder.open ? (
            <FolderSimple weight="fill" size={24} aria-hidden />
          ) : (
            <span className="grid grid-cols-2 gap-1" aria-hidden>
              {members.slice(0, PREVIEW_COUNT).map((c) => (
                // 18 px iniciāļi nav salasāmi (6 px burti), tāpēc tikai grupas krāsa.
                <span key={c.id} data-color={c.color} className="block size-[18px] rounded-[8px] bg-accent" />
              ))}
            </span>
          )}
        </button>
      </div>
      {folder.open && (
        <ul aria-label={folder.name} className="relative mt-2 flex w-full flex-col gap-2 pb-1">
          {members.map((club) => (
            <RailLink
              key={club.id}
              href={`/g/${club.slug}/cats`}
              match={`/g/${club.slug}`}
              label={club.name}
              railId={club.id}
              railParent={folder.id}
              className={draggingId === club.id ? "opacity-40" : undefined}
            >
              <ClubIcon name={club.name} color={club.color} locked={club.locked} />
            </RailLink>
          ))}
        </ul>
      )}
    </motion.li>
  );
}

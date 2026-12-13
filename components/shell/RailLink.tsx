"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

interface RailLinkProps {
  href: string;
  match: string;
  label: string;
  children: ReactNode;
  // Grupas ID joslas vilkšanai un tastatūrai (ClubRail). Bez tā saite nav velkama.
  railId?: string;
  railParent?: string;
  className?: string;
  // true: Next ielādē visu lapu iepriekš (forums atveras bez ielādes skata).
  prefetch?: boolean;
}

export function useIsActive(match: string) {
  const pathname = usePathname();
  return pathname === match || pathname.startsWith(`${match}/`);
}

// Aktīvo grupu nosaka pēc adreses. Pa kreisi balta josliņa kā Discord.
export function RailLink({ href, match, label, children, railId, railParent, className, prefetch }: RailLinkProps) {
  const active = useIsActive(match);
  return (
    <motion.li
      // Velkamās grupas pārslīd uz jauno vietu. reduced motion: uzreiz (MotionConfig saknē).
      layout={railId ? "position" : false}
      transition={{ type: "spring", stiffness: 520, damping: 40 }}
      className={cx("group/rail relative flex justify-center", className)}
      data-rail-id={railId}
      data-rail-kind={railId ? "club" : undefined}
      data-rail-parent={railParent}
    >
      <span
        className={cx(
          "absolute top-1/2 left-0 w-1 -translate-y-1/2 rounded-r-full bg-text transition-[height] duration-200",
          active ? "h-9" : "h-0 group-hover/rail:h-4",
        )}
        aria-hidden
      />
      <Link
        href={href}
        prefetch={prefetch}
        aria-label={label}
        title={label}
        aria-current={active ? "page" : undefined}
        draggable={railId ? false : undefined}
        className="group/link rounded-[20px] [&[aria-current=page]>span]:rounded-[14px] hover:[&>span]:rounded-[14px]"
      >
        {children}
      </Link>
    </motion.li>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

// Aktīvo grupu nosaka pēc adreses. Pa kreisi balta josliņa kā Discord.
export function RailLink({ href, match, label, children }: { href: string; match: string; label: string; children: ReactNode }) {
  const pathname = usePathname();
  const active = pathname === match || pathname.startsWith(`${match}/`);
  return (
    <li className="group relative flex justify-center">
      <span
        className={cx(
          "absolute top-1/2 left-0 w-1 -translate-y-1/2 rounded-r-full bg-text transition-[height] duration-200",
          active ? "h-9" : "h-0 group-hover:h-4",
        )}
        aria-hidden
      />
      <Link
        href={href}
        aria-label={label}
        title={label}
        aria-current={active ? "page" : undefined}
        className="group/link rounded-[20px] [&[aria-current=page]>span]:rounded-[14px] hover:[&>span]:rounded-[14px]"
      >
        {children}
      </Link>
    </li>
  );
}

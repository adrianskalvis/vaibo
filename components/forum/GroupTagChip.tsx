import Link from "next/link";
import type { ClubTag } from "@/lib/data/forum";
import { cx } from "@/lib/cx";

interface GroupTagChipProps {
  tag: ClubTag;
  href: string;
  active?: boolean;
  size?: "sm" | "md";
}

// Grupas birka: grupas krāsa visā virsmā ar tumšu tekstu (DIZAINS.md "Krāsas"). Klikšķis filtrē forumu.
export function GroupTagChip({ tag, href, active, size = "md" }: GroupTagChipProps) {
  return (
    <Link
      href={href}
      data-color={tag.color}
      aria-pressed={size === "md" ? Boolean(active) : undefined}
      title={tag.name}
      className={cx(
        "inline-flex shrink-0 items-center font-semibold",
        size === "sm" ? "relative after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[''] rounded-[8px] bg-accent px-1.5 py-0.5 text-on-color" : "min-h-11 rounded-[8px] px-3 text-sm md:min-h-9",
        size === "md" && (active ? "bg-accent text-on-color" : "bg-surface text-accent-ink hover:underline"),
      )}
    >
      #{tag.slug}
    </Link>
  );
}

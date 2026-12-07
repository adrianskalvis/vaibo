import { LockSimple } from "@phosphor-icons/react/dist/ssr";
import type { ClubColor } from "@/lib/types";
import { cx } from "@/lib/cx";

export function initials(name: string) {
  const words = name.split(/\s+/).filter(Boolean);
  if (words.length === 1) return words[0].slice(0, 2);
  return (words[0][0] + words[1][0]).toUpperCase();
}

interface ClubIconProps {
  name: string;
  color: ClubColor;
  size?: number;
  active?: boolean;
  locked?: boolean;
  className?: string;
}

// Grupas ikona: grupas krāsa, iniciāļi. Aktīvai stūri kļūst asāki.
export function ClubIcon({ name, color, size = 48, active, locked, className }: ClubIconProps) {
  return (
    <span
      data-color={color}
      className={cx(
        "relative grid shrink-0 place-items-center bg-accent font-display font-extrabold text-on-color transition-[border-radius] duration-200",
        active ? "rounded-[14px]" : "rounded-[20px]",
        className,
      )}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}
      aria-hidden
    >
      {initials(name)}
      {locked && (
        <span className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full bg-bg text-text">
          <LockSimple weight="fill" size={11} />
        </span>
      )}
    </span>
  );
}

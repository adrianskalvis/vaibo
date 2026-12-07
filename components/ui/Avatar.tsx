import { cx, hashOf } from "@/lib/cx";
import { CLUB_COLORS } from "@/lib/types";

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: number;
  className?: string;
}

// Bez attēla: iniciālis uz krāsas no komplekta.
export function Avatar({ name, src, size = 36, className }: AvatarProps) {
  const color = CLUB_COLORS[hashOf(name) % CLUB_COLORS.length];
  const style = { width: size, height: size, fontSize: Math.round(size * 0.42) };
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        className={cx("shrink-0 rounded-full object-cover", className)}
        style={style}
      />
    );
  }
  return (
    <span
      data-color={color}
      aria-hidden
      className={cx("grid shrink-0 place-items-center rounded-full bg-accent font-display font-bold text-on-color", className)}
      style={style}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

"use client";

import { cx, hashOf } from "@/lib/cx";
import { CLUB_COLORS } from "@/lib/types";
import { isStickerAvatar } from "@/lib/avatar/rules";
import { useAvatarOverride } from "@/lib/avatar/store";

interface AvatarProps {
  name: string;
  src?: string | null;
  // Ar userId avatārs mainās uzreiz, kad lietotājs nomaina bildi (lib/avatar/store.ts).
  userId?: string;
  size?: number;
  className?: string;
}

// Bez attēla: iniciālis uz krāsas no komplekta. Uzlīmes avatārs: uzlīme uz pelēka apļa.
export function Avatar({ name, src: serverSrc, userId, size = 36, className }: AvatarProps) {
  const override = useAvatarOverride(userId);
  const src = override ? override.src : serverSrc;
  const color = CLUB_COLORS[hashOf(name) % CLUB_COLORS.length];
  const style = { width: size, height: size, fontSize: Math.round(size * 0.42) };
  if (src) {
    const sticker = isStickerAvatar(src);
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        width={size}
        height={size}
        data-avatar={userId}
        className={cx("shrink-0 rounded-full", sticker ? "bg-raised object-contain p-[12%]" : "object-cover", className)}
        style={style}
      />
    );
  }
  return (
    <span
      data-color={color}
      data-avatar={userId}
      aria-hidden
      className={cx("grid shrink-0 place-items-center rounded-full bg-accent font-display font-bold text-on-color", className)}
      style={style}
    >
      {name.slice(0, 1).toUpperCase()}
    </span>
  );
}

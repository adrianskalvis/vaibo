import type { ClubColor } from "@/lib/types";

function initials(name: string) {
  const words = name.split(/\s+/).filter(Boolean);
  return words.length === 1 ? words[0].slice(0, 2) : (words[0][0] + words[1][0]).toUpperCase();
}

// Klienta versija bez SSR ikonām: tikai iniciāļi grupas krāsā.
export function ClubIconClient({ name, color, size = 48 }: { name: string; color: ClubColor; size?: number }) {
  return (
    <span
      data-color={color}
      aria-hidden
      className="grid shrink-0 place-items-center rounded-[20px] bg-accent font-display font-extrabold text-on-color"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.34) }}
    >
      {initials(name)}
    </span>
  );
}

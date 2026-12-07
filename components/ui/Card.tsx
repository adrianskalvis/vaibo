import type { ComponentProps } from "react";
import type { ClubColor } from "@/lib/types";
import { cx } from "@/lib/cx";

interface CardProps extends ComponentProps<"div"> {
  // Krāsaina kartīte ir vesela plakana virsma ar tumšu tekstu. Bez krāsas: klusa virsma.
  color?: ClubColor;
  pad?: "sm" | "md" | "lg";
}

const pads = { sm: "p-3", md: "p-5", lg: "p-7" };

export function Card({ color, pad = "md", className, ...props }: CardProps) {
  return (
    <div
      data-color={color}
      className={cx(
        "rounded-[20px]",
        pads[pad],
        color ? "bg-accent text-on-color" : "bg-surface text-text",
        className,
      )}
      {...props}
    />
  );
}

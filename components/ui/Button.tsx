import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cx } from "@/lib/cx";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "dangerSoft" | "onRaised" | "onColor";
type Size = "sm" | "md" | "lg" | "xl";

const base =
  "inline-flex items-center justify-center gap-2 font-semibold rounded-[12px] select-none " +
  "transition-[transform,filter,background-color,color] duration-150 active:scale-[0.97] " +
  "disabled:bg-raised disabled:text-muted disabled:pointer-events-none whitespace-nowrap";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-on-color hover:brightness-105",
  secondary: "bg-raised text-text hover:bg-line",
  ghost: "text-muted hover:text-text hover:bg-raised",
  danger: "bg-kirsis text-on-color hover:brightness-105",
  // Bīstama darbība, kas vēl prasīs apstiprinājumu: ķirša teksts uz virsmas, pilnais ķirsis paliek apstiprinājumam.
  dangerSoft: "bg-surface text-[var(--kirsis-ink)] hover:bg-line",
  // Sekundāra poga rindā, kuras fons jau ir bg-raised (grupas iestatījumu biedru saraksts).
  onRaised: "bg-surface text-text hover:bg-line",
  // Galvenā poga uz krāsainas kartītes (bg-accent): balta kā XP zīme, citādi poga saplūst ar kartīti.
  onColor: "bg-white text-[#0e1020] hover:brightness-95",
};

const sizes: Record<Size, string> = {
  sm: "min-h-11 px-3 text-sm md:min-h-9",
  md: "min-h-11 px-4 text-[15px]",
  lg: "min-h-12 px-5 text-base",
  xl: "min-h-16 px-8 text-xl",
};

interface StyleProps {
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
}

export function buttonClass({ variant = "primary", size = "md", className }: Omit<StyleProps, "children">) {
  return cx(base, variants[variant], sizes[size], className);
}

export function Button({ variant, size, className, ...props }: StyleProps & ComponentProps<"button">) {
  return <button className={buttonClass({ variant, size, className })} {...props} />;
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: StyleProps & ComponentProps<typeof Link>) {
  return <Link className={buttonClass({ variant, size, className })} {...props} />;
}

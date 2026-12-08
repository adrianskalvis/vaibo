import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

export type PerkColor = "zale" | "kirsis" | "saule" | "debess" | "plume";

const BG: Record<PerkColor, string> = {
  zale: "bg-zale",
  kirsis: "bg-kirsis",
  saule: "bg-saule",
  debess: "bg-debess",
  plume: "bg-plume",
};

interface PerkCardProps {
  id: string;
  color: PerkColor;
  title: string;
  text: string;
  soon?: boolean;
  flip?: boolean;
  stacked?: boolean;
  children: ReactNode;
}

// Liela vienkrāsaina kartīte: teksts vienā pusē, priekšskatījums otrā. Datorā puses mainās pēc kārtas.
export function PerkCard({ id, color, title, text, soon, flip, stacked, children }: PerkCardProps) {
  return (
    <article
      aria-labelledby={`${id}-title`}
      data-perk={id}
      className={cx("grid items-center gap-5 rounded-[20px] p-5 text-on-color md:p-8", !stacked && "md:grid-cols-2 md:gap-8", BG[color])}
    >
      <div className={cx(flip && !stacked && "md:order-2")}>
        <h3 id={`${id}-title`} className="font-display text-3xl leading-tight font-extrabold md:text-4xl">
          {title}
          {soon && <span className="ml-3 inline-block -translate-y-1.5 rounded-[8px] bg-bg px-2 py-1 align-middle font-sans text-xs font-semibold text-text">Drīz</span>}
        </h3>
        <p className="mt-3 max-w-sm text-base">{text}</p>
      </div>
      <div className="rounded-[12px] bg-bg p-4 text-text">{children}</div>
    </article>
  );
}

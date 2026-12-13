import Link from "next/link";
import { ArrowSquareOut, Code, GithubLogo, Hourglass } from "@phosphor-icons/react/dist/ssr";
import { ReportButton } from "@/components/ReportButton";
import type { ShipView } from "@/lib/data/ships";
import { timeAgo } from "@/lib/format";
import { cx } from "@/lib/cx";

// Projekts ar autora vārdu un grupu. Krāsa ir grupas krāsa.
export function ShipCard({ ship, className }: { ship: ShipView; className?: string }) {
  const pending = ship.status !== "approved";
  const chip = cx("inline-flex min-h-9 items-center gap-1.5 rounded-[8px] px-2.5", pending ? "bg-raised" : "bg-on-color/10");
  return (
    <article
      data-color={ship.club_color ?? "debess"}
      className={cx("flex flex-col gap-3 rounded-[20px] p-5", pending ? "bg-surface" : "bg-accent text-on-color", className)}
    >
      <p className={cx("text-sm font-semibold", pending ? "text-muted" : "")}>
        <Link href={`/u/${ship.author}`} className="underline-offset-2 hover:underline">
          {ship.author}
        </Link>
        {ship.club_name && <>, {ship.club_name}</>}
      </p>
      <h3 className="font-display text-2xl leading-tight font-extrabold">
        <Link href={`/projekts/${ship.id}`} className="underline-offset-4 hover:underline">
          {ship.title}
        </Link>
      </h3>
      {ship.description && <p className={"text-[15px]"}>{ship.description}</p>}
      <div className="mt-auto flex flex-wrap items-center gap-2 pt-1 text-sm font-semibold">
        <Link href={`/projekts/${ship.id}?cilne=kods`} className={chip}>
          <Code weight="bold" size={16} aria-hidden /> Kods
        </Link>
        <a href={ship.repo_url} target="_blank" rel="noopener noreferrer" className={chip}>
          <GithubLogo weight="fill" size={16} aria-hidden /> Atvērt GitHub
        </a>
        {ship.demo_url && (
          <a href={ship.demo_url} target="_blank" rel="noopener noreferrer" className={chip}>
            <ArrowSquareOut weight="bold" size={16} aria-hidden /> Pamēģināt
          </a>
        )}
        <span className={cx("ml-auto text-xs", pending ? "text-muted" : "")}>{timeAgo(ship.created_at)}</span>
        {!pending && <ReportButton targetType="ship" targetId={ship.id} compact className="text-on-color/70 hover:bg-on-color/10 hover:text-on-color" />}
      </div>
      {pending && (
        <p className="flex items-center gap-1.5 text-sm font-medium text-muted">
          <Hourglass weight="fill" size={14} aria-hidden />
          {ship.status === "pending" ? "Gaida apstiprinājumu. Pēc tam 50 XP un uzlīme." : "Nav apstiprināts."}
        </p>
      )}
    </article>
  );
}

import Link from "next/link";
import { CaretRight, File, Folder } from "@phosphor-icons/react/dist/ssr";
import type { TreeNode } from "@/lib/github/parse";
import { cx } from "@/lib/cx";

// Repozitorija failu koks (punkts 28). Mapes ir <details>, tāpēc atveras bez JavaScript.
// Mapes ceļā uz atvērto failu ir atvērtas.
export function RepoTree({ nodes, base, current, open }: { nodes: TreeNode[]; base: string; current: string | null; open: ReadonlySet<string> }) {
  return (
    <ul className="text-sm">
      {nodes.map((n) =>
        n.type === "tree" ? (
          <li key={n.path}>
            <details open={open.has(n.path)}>
              <summary className="flex min-h-11 md:min-h-9 cursor-pointer list-none items-center gap-1.5 rounded-[8px] px-2 text-muted hover:bg-raised hover:text-text [&::-webkit-details-marker]:hidden">
                <CaretRight size={12} weight="bold" aria-hidden className="shrink-0 transition-transform [details[open]>summary>&]:rotate-90 motion-reduce:transition-none" />
                <Folder size={16} weight="fill" aria-hidden className="shrink-0" />
                <span className="truncate">{n.name}</span>
              </summary>
              <div className="ml-3 border-l border-line/60 pl-1">
                <RepoTree nodes={n.children} base={base} current={current} open={open} />
              </div>
            </details>
          </li>
        ) : (
          <li key={n.path}>
            <Link
              href={`${base}&fails=${encodeURIComponent(n.path)}`}
              aria-current={current === n.path ? "page" : undefined}
              className={cx(
                "flex min-h-11 md:min-h-9 items-center gap-1.5 rounded-[8px] px-2 pl-[26px]",
                current === n.path ? "bg-raised font-semibold text-text" : "text-muted hover:bg-raised hover:text-text",
              )}
            >
              <File size={16} aria-hidden className="shrink-0" />
              <span className="truncate">{n.name}</span>
            </Link>
          </li>
        ),
      )}
    </ul>
  );
}

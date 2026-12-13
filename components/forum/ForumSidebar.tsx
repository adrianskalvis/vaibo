import Link from "next/link";
import { ArrowFatUp, ChatCircle } from "@phosphor-icons/react/dist/ssr";
import { GroupTagChip } from "@/components/forum/GroupTagChip";
import { NewClubTagForm } from "@/components/forum/NewClubTagForm";
import type { ForumSidebarData } from "@/lib/data/forum";
import { forumHref, withGroupToggled, type ForumFilter } from "@/lib/forum-filter";
import { plural } from "@/lib/format";

interface ForumSidebarProps {
  data: ForumSidebarData;
  base: string;
  filter: ForumFilter;
  adminClubs: Array<{ id: string; name: string }>;
}

// Foruma labā josla no 1024 px: populārās tēmas un grupu birkas. Telefonā birkas ir rindā virs plūsmas.
export function ForumSidebar({ data, base, filter, adminClubs }: ForumSidebarProps) {
  return (
    <aside aria-label="Foruma josla" className="hidden w-72 shrink-0 space-y-4 lg:block">
      <section className="rounded-[20px] bg-surface p-4">
        <h2 className="mb-2 font-display text-base font-bold">Populārākās šomēnes</h2>
        {data.popular.length === 0 ? (
          <p className="text-sm text-muted">Šomēnes vēl nav tēmu.</p>
        ) : (
          <ol className="space-y-1">
            {data.popular.map((t) => (
              <li key={t.id}>
                <Link href={`${base}/${t.id}`} className="block rounded-[8px] px-2 py-1.5 hover:bg-raised">
                  <span className="line-clamp-2 text-sm font-medium">{t.title}</span>
                  <span className="mt-0.5 flex gap-3 text-xs text-muted">
                    <span className="inline-flex items-center gap-1">
                      <ArrowFatUp weight="fill" size={12} aria-hidden />
                      {t.score}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <ChatCircle weight="fill" size={12} aria-hidden />
                      {t.reply_count}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section className="rounded-[20px] bg-surface p-4">
        <h2 className="font-display text-base font-bold">Grupu birkas</h2>
        <p className="mb-2 text-xs text-muted">Var izvēlēties vairākas.</p>
        {data.groupTags.length === 0 ? (
          <p className="text-sm text-muted">Birku vēl nav.</p>
        ) : (
          <ul className="flex flex-wrap gap-1.5">
            {data.groupTags.map((t) => (
              <li key={t.slug} className="flex items-center">
                <GroupTagChip tag={t} href={forumHref(base, withGroupToggled(filter, t.slug))} active={filter.groups.includes(t.slug)} />
                <span className="sr-only">, {t.post_count} {plural(t.post_count, "tēma", "tēmas")}</span>
              </li>
            ))}
          </ul>
        )}
        {adminClubs.length > 0 && <NewClubTagForm clubs={adminClubs} />}
      </section>
    </aside>
  );
}

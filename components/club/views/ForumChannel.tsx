import Link from "next/link";
import { ChatCircle, X } from "@phosphor-icons/react/dist/ssr";
import { NewTopicButton } from "@/components/forum/NewTopicButton";
import { VoteButtons } from "@/components/forum/VoteButtons";
import { ForumSidebar } from "@/components/forum/ForumSidebar";
import { NewClubTagForm } from "@/components/forum/NewClubTagForm";
import { GroupTagChip } from "@/components/forum/GroupTagChip";
import { getForumFeed, getForumSidebar, getMyGroupTags, getAdminClubsForTags, getClubTagIds } from "@/lib/data/forum";
import { ReportButton } from "@/components/ReportButton";
import type { ClubView } from "@/lib/data/clubs";
import type { Me } from "@/lib/data/me";
import { FORUM_TAGS } from "@/lib/forum-tags";
import { FORUM_SORTS, clearFilter, forumHref, hasFilter, withGroupToggled, withSort, withTagToggled, type ForumFilter } from "@/lib/forum-filter";
import { plural, timeAgo } from "@/lib/format";
import { cx } from "@/lib/cx";
import { MascotSlot } from "@/components/ui/MascotSlot";

const chip = "inline-flex min-h-11 md:min-h-9 shrink-0 items-center gap-1 rounded-[8px] px-3 text-sm font-medium";

// Galvenais forums (punkts 29): plūsma vidū, kārtošana, birkas, labajā pusē populārās tēmas un grupu birkas.
// Viesis lasa, raksta ienākuši lietotāji (visi ir galvenās grupas biedri). Filtrs dzīvo adresē, tāpēc JavaScript nav vajadzīgs.
export async function ForumChannel({ club, me, filter }: { club: ClubView; me: Me | null; filter: ForumFilter }) {
  const base = `/g/${club.slug}/forums`;
  const [topics, sidebar, myTags, adminClubs, tagIds] = await Promise.all([getForumFeed(filter), getForumSidebar(), getMyGroupTags(), getAdminClubsForTags(), getClubTagIds(filter.groups)]);
  const href = (f: ForumFilter) => forumHref(base, f);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 gap-6 px-3 py-4 md:px-6">
      <div className="min-w-0 flex-1">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <nav aria-label="Kārtošana" className="flex gap-1 rounded-[12px] bg-surface p-1">
            {FORUM_SORTS.map((s) => (
              <Link
                key={s.id}
                href={href(withSort(filter, s.id))}
                aria-current={s.id === filter.sort ? "page" : undefined}
                className={cx("inline-flex min-h-11 items-center rounded-[8px] px-3 text-sm font-semibold md:min-h-9", s.id === filter.sort ? "bg-raised text-text" : "text-muted hover:text-text")}
              >
                {s.label}
              </Link>
            ))}
          </nav>
          <span className="flex-1" />
          {me && club.isMember && <NewTopicButton clubId={club.id} clubSlug={club.slug} groupTags={myTags} preselect={filter.groups} />}
        </div>

        <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1 scroll-snap-x" role="group" aria-label="Birkas">
          {FORUM_TAGS.map((t) => {
            const on = filter.tags.includes(t);
            return (
              <Link key={t} href={href(withTagToggled(filter, t))} aria-pressed={on} className={cx(chip, on ? "bg-accent text-on-color" : "bg-surface text-muted hover:text-text")}>
                {t}
              </Link>
            );
          })}
        </div>

        {/* Telefonā labās joslas nav, tāpēc grupu birkas ir rindā zem tēmu birkām. */}
        {sidebar.groupTags.length > 0 && (
          <div className="mb-3 flex gap-1.5 overflow-x-auto pb-1 scroll-snap-x lg:hidden" role="group" aria-label="Grupu birkas">
            {sidebar.groupTags.map((t) => (
              <GroupTagChip key={t.slug} tag={t} href={href(withGroupToggled(filter, t.slug))} active={filter.groups.includes(t.slug)} />
            ))}
          </div>
        )}

        {hasFilter(filter) && (
          <div className="mb-3 flex flex-wrap items-center gap-1.5 text-sm" aria-label="Izvēlētais filtrs">
            <span className="text-muted">Tēmas ar visām birkām:</span>
            {filter.tags.map((t) => (
              <Link key={t} href={href(withTagToggled(filter, t))} className={cx(chip, "bg-raised text-text")} aria-label={`Noņemt birku ${t}`}>
                {t}
                <X size={12} weight="bold" aria-hidden />
              </Link>
            ))}
            {filter.groups.map((g) => {
              const tagId = tagIds.get(g);
              return (
                <span key={g} className="inline-flex items-center">
                  <Link href={href(withGroupToggled(filter, g))} className={cx(chip, "bg-raised text-text")} aria-label={`Noņemt grupas birku ${g}`}>
                    #{g}
                    <X size={12} weight="bold" aria-hidden />
                  </Link>
                  {me && tagId && <ReportButton targetType="club_tag" targetId={tagId} compact label={`Ziņot par birku #${g}`} className="ml-0.5" />}
                </span>
              );
            })}
            <Link href={href(clearFilter(filter))} className="ml-1 inline-flex min-h-11 md:min-h-9 items-center px-1 font-semibold text-accent-ink hover:underline">
              Notīrīt
            </Link>
          </div>
        )}

        {topics.length === 0 ? (
          <div className="rounded-[20px] bg-surface p-8 text-center">
            <MascotSlot mood="muzika" size={112} className="mx-auto mb-3" />
            <p className="font-display text-xl font-bold">
              {hasFilter(filter) ? "Ar šīm birkām vēl nekā nav." : filter.sort === "neatbildetas" ? "Visām tēmām jau ir atbildes." : "Te vēl klusums."}
            </p>
            <p className="mt-1 text-muted">{me ? "Uzdod pirmo jautājumu." : "Ienāc, lai uzdotu jautājumu."}</p>
          </div>
        ) : (
          <ul className="space-y-2" aria-label="Tēmas">
            {topics.map((t) => (
              <li key={t.id} data-testid="forum-topic" className="flex gap-2 rounded-[20px] bg-surface p-3 md:p-4">
                <VoteButtons postId={t.id} score={t.score} myVote={t.my_vote} canVote={Boolean(me && club.isMember)} />
                <div className="min-w-0 flex-1 py-1">
                  <Link href={`${base}/${t.id}`} className="block hover:underline">
                    <h2 className="font-display text-lg leading-snug font-bold">{t.title}</h2>
                  </Link>
                  <p className="mt-1 line-clamp-2 text-sm text-muted">{t.body}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
                    <span className="font-semibold text-text">{t.author}</span>
                    <span>{timeAgo(t.created_at)}</span>
                    <Link href={`${base}/${t.id}#atbildes`} className="relative after:absolute after:-inset-x-1 after:-inset-y-3 after:content-[''] inline-flex items-center gap-1 hover:text-text">
                      <ChatCircle weight="fill" size={13} aria-hidden />
                      {t.reply_count} {plural(t.reply_count, "atbilde", "atbildes")}
                    </Link>
                    {t.club_tags.map((g) => (
                      <GroupTagChip key={g.slug} tag={g} href={href(withGroupToggled(clearFilter(filter), g.slug))} size="sm" />
                    ))}
                    {t.tags.map((x) => (
                      <span key={x} className="rounded-[8px] bg-raised px-1.5 py-0.5">
                        {x}
                      </span>
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}

        {/* Telefonā labās joslas nav, tāpēc grupas birku pārvaldība ir zem plūsmas. */}
        {adminClubs.length > 0 && (
          <section aria-label="Grupas birku pārvaldība" className="mt-4 rounded-[20px] bg-surface px-4 py-3 lg:hidden">
            <NewClubTagForm clubs={adminClubs} className="" />
          </section>
        )}
      </div>

      <ForumSidebar data={sidebar} base={base} filter={filter} adminClubs={adminClubs} />
    </div>
  );
}

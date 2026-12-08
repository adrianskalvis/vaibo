import Link from "next/link";
import { ChatCircle } from "@phosphor-icons/react/dist/ssr";
import { NewTopicButton } from "@/components/forum/NewTopicButton";
import { VoteButtons } from "@/components/forum/VoteButtons";
import { getTopics, type ForumSort } from "@/lib/data/forum";
import type { ClubView } from "@/lib/data/clubs";
import type { Me } from "@/lib/data/me";
import { FORUM_TAGS } from "@/lib/forum-tags";
import { timeAgo } from "@/lib/format";
import { cx } from "@/lib/cx";
import { MascotSlot } from "@/components/ui/MascotSlot";

const SORTS: Array<{ id: ForumSort; label: string }> = [
  { id: "aktivas", label: "Aktīvās" },
  { id: "jaunas", label: "Jaunās" },
  { id: "balsis", label: "Balsis" },
];

// Forums: saraksts, kārtošana, birkas. Viesis lasa, raksta biedri.
export async function ForumChannel({ club, me, sort, tag }: { club: ClubView; me: Me | null; sort: ForumSort; tag?: string }) {
  const topics = await getTopics(club.id, sort, tag);
  const base = `/g/${club.slug}/forums`;
  const href = (s: ForumSort, t?: string) => `${base}?sort=${s}${t ? `&birka=${encodeURIComponent(t)}` : ""}`;

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-3 py-4 md:px-6">
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <nav aria-label="Kārtošana" className="flex gap-1 rounded-[12px] bg-surface p-1">
          {SORTS.map((s) => (
            <Link
              key={s.id}
              href={href(s.id, tag)}
              aria-current={s.id === sort ? "page" : undefined}
              className={cx("inline-flex min-h-9 items-center rounded-[8px] px-3 text-sm font-semibold", s.id === sort ? "bg-raised text-text" : "text-muted hover:text-text")}
            >
              {s.label}
            </Link>
          ))}
        </nav>
        <span className="flex-1" />
        {me && club.isMember && <NewTopicButton clubId={club.id} clubSlug={club.slug} />}
      </div>
      <div className="mb-4 flex gap-1.5 overflow-x-auto pb-1 scroll-snap-x" aria-label="Birkas">
        <Link href={href(sort)} className={cx("min-h-9 shrink-0 rounded-[8px] px-3 py-2 text-sm font-medium", !tag ? "bg-accent text-on-color" : "bg-surface text-muted")}>
          visas
        </Link>
        {FORUM_TAGS.map((t) => (
          <Link key={t} href={href(sort, t)} className={cx("min-h-9 shrink-0 rounded-[8px] px-3 py-2 text-sm font-medium", tag === t ? "bg-accent text-on-color" : "bg-surface text-muted")}>
            {t}
          </Link>
        ))}
      </div>
      {topics.length === 0 ? (
        <div className="rounded-[20px] bg-surface p-8 text-center">
          <MascotSlot mood="muzika" size={112} className="mx-auto mb-3" />
          <p className="font-display text-xl font-bold">{tag ? `Ar birku "${tag}" vēl nekā nav.` : "Te vēl klusums."}</p>
          <p className="mt-1 text-muted">{club.isMember ? "Uzdod pirmo jautājumu. Kāds atbildēs." : "Ienāc grupā, lai uzdotu jautājumu."}</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {topics.map((t) => (
            <li key={t.id} className="flex gap-2 rounded-[20px] bg-surface p-3 md:p-4">
              <VoteButtons postId={t.id} score={t.score} myVote={t.my_vote} canVote={Boolean(me && club.isMember)} />
              <Link href={`${base}/${t.id}`} className="min-w-0 flex-1 py-1">
                <h2 className="font-display text-lg leading-snug font-bold">{t.title}</h2>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{t.body}</p>
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span className="font-semibold text-text">{t.author}</span>
                  <span>{timeAgo(t.created_at)}</span>
                  <span className="inline-flex items-center gap-1">
                    <ChatCircle weight="fill" size={13} aria-hidden />
                    {t.reply_count} atbildes
                  </span>
                  {t.tags.map((x) => (
                    <span key={x} className="rounded-[8px] bg-raised px-1.5 py-0.5">
                      {x}
                    </span>
                  ))}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

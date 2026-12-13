import type { Metadata } from "next";
import Link from "next/link";
import { ChatCircle, Compass, LockSimple, Users } from "@phosphor-icons/react/dist/ssr";
import { PageHeader } from "@/components/shell/PageHeader";
import { JoinButton } from "@/components/club/JoinButton";
import { InviteForm } from "@/components/club/InviteForm";
import { ButtonLink } from "@/components/ui/Button";
import { getMyClubs, getPublicClubs } from "@/lib/data/clubs";
import { getMe, getSession } from "@/lib/data/me";
import { withGroupTag } from "@/lib/forum-group-tag";
import { INTERESTS, type ClubColor } from "@/lib/types";
import { timeAgo } from "@/lib/format";

export const metadata: Metadata = { title: "Atrast grupas" };

interface FreshTopic {
  id: string;
  title: string;
  club_slug: string;
  club_name: string;
  club_color: ClubColor;
  author: string;
  reply_count: number;
  created_at: string;
}

async function getFreshTopics(): Promise<FreshTopic[]> {
  const { sb } = await getSession();
  const { data, error } = await sb
    .from("public_posts")
    .select("id, title, club_slug, club_name, club_color, club_tags, author, reply_count, created_at")
    .order("created_at", { ascending: false })
    .limit(8);
  if (error) console.error("getFreshTopics", error.message);
  return (data ?? []).map(withGroupTag) as FreshTopic[];
}

const interestLabel = (slug: string) => INTERESTS.find((i) => i.slug === slug)?.label ?? slug;
const onColorLink = "inline-flex min-h-11 items-center rounded-[12px] bg-on-color px-4 text-sm font-semibold text-[var(--accent)]";

// Publiskās grupas un svaigās tēmas. Redzams arī viesim.
export default async function DiscoverPage() {
  const [clubs, me, mine, topics] = await Promise.all([getPublicClubs(), getMe(), getMyClubs(), getFreshTopics()]);
  const myIds = new Set(mine.map((c) => c.id));
  const list = clubs.filter((c) => !c.is_main);

  return (
    <>
      <PageHeader title="Atrast grupas" icon={<Compass weight="fill" size={22} />} />
      <div className="mx-auto w-full max-w-5xl flex-1 overflow-y-auto px-3 py-6 md:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <h2 className="font-display text-4xl leading-none font-extrabold md:text-6xl">
            <span className="block">Atrodi grupu</span>
            <span className="block text-[var(--debess-ink)]">vai uztaisi savu</span>
          </h2>
          {me && (
            <ButtonLink href="/jauna-grupa" variant="secondary">
              Izveidot grupu
            </ButtonLink>
          )}
        </div>

        {me && (
          <div className="mb-8 max-w-md">
            <p className="mb-2 text-sm font-semibold">Tev ir ielūguma kods?</p>
            <InviteForm />
          </div>
        )}

        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((c) => {
            const isPrivate = c.visibility === "private";
            const isMember = myIds.has(c.id);
            return (
              <li key={c.id} data-color={c.color} className="flex flex-col rounded-[20px] bg-accent p-5 text-on-color">
                <div className="flex items-start justify-between gap-2">
                  <Link href={`/g/${c.slug}/${isPrivate ? "cats" : "forums"}`} className="font-display text-2xl leading-tight font-extrabold hover:underline">
                    {c.name}
                  </Link>
                  {isPrivate && <LockSimple weight="fill" size={20} aria-label="Privāta grupa" className="shrink-0" />}
                </div>
                <p className="mt-2 text-[15px]">{isPrivate ? "Privāta grupa. Saturu redz tikai biedri." : (c.description ?? "")}</p>
                {!isPrivate && c.interests && c.interests.length > 0 && (
                  <p className="mt-3 flex flex-wrap gap-1">
                    {c.interests.map((i) => (
                      <span key={i} className="rounded-[8px] bg-on-color/10 px-2 py-0.5 text-xs font-semibold">
                        {interestLabel(i)}
                      </span>
                    ))}
                  </p>
                )}
                <div className="mt-auto flex items-center justify-between gap-2 pt-5">
                  <span className="inline-flex items-center gap-1 text-sm font-semibold">
                    <Users weight="fill" size={16} aria-hidden /> {c.member_count} biedri
                  </span>
                  {isMember ? (
                    <Link href={`/g/${c.slug}/cats`} className={onColorLink}>
                      Atvērt
                    </Link>
                  ) : me ? (
                    <JoinButton clubId={c.id} isPrivate={isPrivate} size="md" className="!bg-on-color !text-[var(--accent)]" />
                  ) : (
                    <Link href={`/g/${c.slug}/forums`} className={onColorLink}>
                      Skatīties
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>

        <section className="mt-12 mb-6" aria-labelledby="svaigi">
          <h2 id="svaigi" className="mb-4 font-display text-2xl font-bold">
            Svaigākās tēmas
          </h2>
          {topics.length === 0 ? (
            <p className="text-muted">Te vēl klusums. Uzraksti pirmais kādā grupā.</p>
          ) : (
            <ul className="space-y-2">
              {topics.map((t) => (
                <li key={t.id}>
                  <Link href={`/g/${t.club_slug}/forums/${t.id}`} className="flex items-center gap-3 rounded-[20px] bg-surface p-4 hover:bg-raised">
                    <span data-color={t.club_color} className="size-3 shrink-0 rounded-full bg-accent" aria-hidden />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{t.title}</span>
                      <span className="text-xs text-muted">
                        {t.club_name}, {t.author}, {timeAgo(t.created_at)}
                      </span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-sm text-muted">
                      <ChatCircle weight="fill" size={14} aria-hidden /> {t.reply_count}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
}

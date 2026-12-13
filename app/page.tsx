import type { Metadata } from "next";
import Link from "next/link";
import { ChatCircle } from "@phosphor-icons/react/dist/ssr";
import { HeroCover } from "@/components/home/HeroCover";
import { PlusPreview } from "@/components/plus/PlusPreview";
import { PrizeArt } from "@/components/prizes/PrizeArt";
import { EventCard } from "@/components/events/EventCard";
import { GlassNav } from "@/components/ui/GlassNav";
import { ButtonLink } from "@/components/ui/Button";
import { defaultPlacement } from "@/lib/stickers";
import { getMe, getSession } from "@/lib/data/me";
import { withGroupTag } from "@/lib/forum-group-tag";
import { getUpcomingPublicEvents } from "@/lib/data/events";
import { getPrizes } from "@/lib/data/prizes";
import { getPublicClubs } from "@/lib/data/clubs";
import { getAllStickers } from "@/lib/data/chat";
import { timeAgo } from "@/lib/format";
import { landingPath } from "@/lib/data/landing";
import { CLUB_COLORS, type ClubColor } from "@/lib/types";
import { MascotSlot } from "@/components/ui/MascotSlot";

export const metadata: Metadata = {
  title: { absolute: "Vaibo" },
  description:
    "Grupas jauniešiem, kas programmē. Čats, forums, pasākumi ar vietu skaitu un balvas par projektiem.",
};

const WEEK_MS = 7 * 24 * 3_600_000;
const MIN_WEEK_EVENTS = 3;
const HERO_STICKERS = [
  "zibens",
  "figuriekavas",
  "kafija",
  "ship-it",
  "rakete",
  "404",
  "pikselu-sirds",
  "kaktuss",
  "austinas",
];
// Rinda sākas līnijā ar virsrakstiem. scroll-padding vajag, citādi snap-start pielīp pie malas.
const rowPad =
  "px-5 scroll-px-5 md:px-[max(1.25rem,calc((100vw-72rem)/2+1.25rem))] md:scroll-px-[max(1.25rem,calc((100vw-72rem)/2+1.25rem))]";

interface Topic {
  id: string;
  title: string;
  club_slug: string;
  club_name: string;
  club_color: ClubColor;
  reply_count: number;
  created_at: string;
}

async function getTopics(): Promise<Topic[]> {
  const { sb } = await getSession();
  const { data, error } = await sb
    .from("public_posts")
    .select(
      "id, title, club_slug, club_name, club_color, club_tags, reply_count, created_at",
    )
    .order("created_at", { ascending: false })
    .limit(5);
  if (error) console.error("home topics", error.message);
  return (data ?? []).map(withGroupTag) as Topic[];
}

// Sākumlapa pēc DIZAINS.md B varianta. Visi saraksti un skaitļi nāk no datubāzes.
export default async function Home() {
  // Ienākušam lietotājam galamērķis "Uz grupām" tiek aprēķināts paralēli pārējiem datiem (punkts 34).
  const [me, landing, events, prizes, topics, clubs, stickers] = await Promise.all([
    getMe(),
    getSession().then(({ sb, user }) => (user ? landingPath(sb) : null)),
    getUpcomingPublicEvents(12),
    getPrizes(),
    getTopics(),
    getPublicClubs(),
    getAllStickers(),
  ]);
  // eslint-disable-next-line react-hooks/purity -- servera lapa renderējas vienreiz katram pieprasījumam
  const weekEnd = Date.now() + WEEK_MS;
  const thisWeek = events.filter(
    (e) => new Date(e.starts_at).getTime() < weekEnd,
  );
  const isWeek = thisWeek.length >= MIN_WEEK_EVENTS;
  const shownEvents = isWeek ? thisWeek : events.slice(0, 6);
  const heroArt = HERO_STICKERS.flatMap((slug) =>
    stickers.filter((s) => s.slug === slug),
  );
  const main = clubs.find((c) => c.is_main);
  const previewCover = heroArt
    .slice(0, 3)
    .map((s, i) => ({ sticker_id: s.id, ...defaultPlacement(s, i) }));
  const holo = stickers.find((s) => s.rarity === "holo");
  const primary = me && landing ? { href: landing, label: "Uz grupām" } : { href: "/ienakt", label: "Ienākt" };

  return (
    <div className="bg-bg">
      <GlassNav className="fixed inset-x-0 top-0 z-50">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3">
          <Link href="/" className="font-display text-xl font-extrabold">
            Vaibo
          </Link>
          <div className="flex items-center gap-1 text-sm font-semibold">
            <Link
              href="/atklat"
              className="rounded-[12px] px-3 py-3 hover:bg-raised md:py-2"
            >
              Grupas
            </Link>
            <Link
              href="/balvas"
              className="rounded-[12px] px-3 py-3 hover:bg-raised md:py-2"
            >
              Balvas
            </Link>
            <Link
              href={primary.href}
              className="rounded-[12px] px-3 py-3 hover:bg-raised md:py-2"
            >
              {primary.label}
            </Link>
          </div>
        </div>
      </GlassNav>

      <main>
        <HeroCover stickers={heroArt}>
          <h1 className="font-display text-[3.5rem] leading-[0.9] font-extrabold tracking-tight md:text-9xl">
            <span className="block">Par projektu</span>
            <span className="block text-[var(--saule-ink)]">dabū uzlīmi</span>
          </h1>
          <p className="mx-auto mt-6 max-w-md text-lg text-muted">
            Grupas jauniešiem, kas programmē. Pavelc kādu uzlīmi, tās nekož.
          </p>
          <ButtonLink href={primary.href} size="xl" className="mt-8">
            {primary.label}
          </ButtonLink>
        </HeroCover>

        <section aria-labelledby="sonedel" className="py-16">
          <div className="mx-auto max-w-6xl px-5">
            <h2
              id="sonedel"
              className="font-display text-4xl font-extrabold md:text-6xl"
            >
              {isWeek ? "Kas notiek šonedēļ" : "Kas notiks drīzumā"}
            </h2>
            <p className="mt-2 text-muted">
              Kartītes apakšā redzi, cik vietas vēl ir brīvas.
            </p>
          </div>
          {shownEvents.length === 0 ? (
            <p className="mx-auto mt-6 max-w-6xl px-5 text-muted">
              Pasākumu vēl nav. Kapteiņi tos liek grupās.
            </p>
          ) : (
            <ul
              className={`scroll-snap-x mt-6 flex gap-4 overflow-x-auto pb-4 ${rowPad}`}
            >
              {shownEvents.map((e) => (
                <li key={e.id} className="w-[300px] shrink-0 snap-start">
                  <EventCard event={e} showClub className="h-full" />
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="plaukts" className="py-16">
          <div className="mx-auto max-w-6xl px-5">
            <h2
              id="plaukts"
              className="font-display text-4xl font-extrabold md:text-6xl"
            >
              <span className="block">Ko var dabūt</span>
              <span className="block text-[var(--zale-ink)]">par XP</span>
            </h2>
            <p className="mt-2 text-muted">
              XP dod uzdevumi un projekti. Uzlīmju paku un hūdiju atsūta pa pastu.
            </p>
          </div>
          <ul
            className={`scroll-snap-x mt-6 flex gap-4 overflow-x-auto pb-4 ${rowPad}`}
          >
            {prizes.map((p, i) => (
              <li
                key={p.id}
                data-color={CLUB_COLORS[i % CLUB_COLORS.length]}
                className="relative flex w-64 shrink-0 snap-start flex-col rounded-[20px] bg-accent p-5 text-on-color"
              >
                <span className="absolute top-4 right-4 rounded-full bg-white px-3 py-1 text-sm font-bold text-[#0e1020]">
                  {p.xp_cost} XP
                </span>
                <PrizeArt title={p.title} className="my-5 h-32" />
                <h3 className="font-display text-xl leading-tight font-extrabold">
                  {p.title}
                </h3>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="runa"
          className="mx-auto max-w-6xl px-5 py-16"
        >
          <h2
            id="runa"
            className="font-display text-4xl font-extrabold md:text-6xl"
          >
            Par ko šobrīd runā
          </h2>
          {topics.length === 0 ? (
            <p className="mt-6 text-muted">Te vēl klusums. Uzraksti pirmais.</p>
          ) : (
            <ul className="mt-6 divide-y divide-line/50 border-y border-line/50">
              {topics.map((t) => (
                <li key={t.id}>
                  <Link
                    href={`/g/${t.club_slug}/forums/${t.id}`}
                    className="flex items-center gap-4 py-4 hover:bg-surface md:px-2"
                  >
                    <span
                      data-color={t.club_color}
                      className="size-3 shrink-0 rounded-full bg-accent"
                      aria-hidden
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block font-display text-lg font-bold md:text-xl">
                        {t.title}
                      </span>
                      <span className="text-sm text-muted">
                        {t.club_name}, {timeAgo(t.created_at)}
                      </span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-muted">
                      <ChatCircle
                        weight="fill"
                        size={16}
                        aria-label="atbildes"
                      />{" "}
                      {t.reply_count}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section
          aria-labelledby="plus"
          className="mx-auto grid max-w-6xl items-center gap-8 px-5 py-16 md:grid-cols-[1fr_1.2fr]"
        >
          <div>
            <h2
              id="plus"
              className="font-display text-4xl font-extrabold md:text-6xl"
            >
              <span className="block">Kā izskatās</span>
              <span className="block text-[var(--plume-ink)]">Vaibo+</span>
            </h2>
            <p className="mt-3 max-w-sm text-muted">
              Vaibo+ dod holo uzlīmes, izceltu vārdu čatā un vēl 2 vāka krāsas.
              Var uzdāvināt draugam.
            </p>
            <ButtonLink href="/vaibo-plus" variant="secondary" className="mt-6">
              Apskatīt Vaibo+
            </ButtonLink>
          </div>
          <PlusPreview
            username={me?.profile.username ?? "tavs_segvards"}
            cover={previewCover}
            holo={holo}
          />
        </section>

        <section className="mx-auto max-w-6xl px-5 pt-24 pb-10 text-center">
          <MascotSlot mood="pamats" size={160} className="mx-auto mb-6" />
          <p className="font-display text-[2.75rem] leading-tight font-extrabold text-balance md:text-7xl">
            <span className="block">Uztaisi kaut ko</span>
            <span className="block text-[var(--zale-ink)]">līdz piektdienai</span>
          </p>
          <ButtonLink href={primary.href} size="xl" className="mt-8">
            {primary.label}
          </ButtonLink>
          <p className="mt-16 text-sm text-muted">
            Taisa Adrians Kalvis, VTDT.{" "}
            <a
              href="https://github.com/adrianskalvis/vaibo"
              className="underline hover:text-text"
            >
              Kods GitHub
            </a>
            .{" "}
            {main && (
              <Link
                href={`/g/${main.slug}/forums`}
                className="underline hover:text-text"
              >
                Raksti forumā
              </Link>
            )}
          </p>
        </section>
      </main>
    </div>
  );
}

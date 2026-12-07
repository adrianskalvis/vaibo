import type { Metadata } from "next";
import Link from "next/link";
import { Gift, Sparkle, Ticket } from "@phosphor-icons/react/dist/ssr";
import { PageHeader } from "@/components/shell/PageHeader";
import { RedeemButton } from "@/components/prizes/RedeemButton";
import { PrizeArt } from "@/components/prizes/PrizeArt";
import { Avatar } from "@/components/ui/Avatar";
import { Sticker } from "@/components/ui/Sticker";
import { getMe } from "@/lib/data/me";
import { getMyTickets, getPrizes, getRaffles, getWeeklyTop } from "@/lib/data/prizes";
import { formatLongDate } from "@/lib/format";
import { CLUB_COLORS } from "@/lib/types";

export const metadata: Metadata = { title: "Balvas" };

const STREAK_REWARDS = [
  { days: 3, slug: "kafija", name: "Kafijas krūze" },
  { days: 7, slug: "terminalis", name: "Terminālis" },
  { days: 30, slug: "disketes", name: "Disketes" },
];

// Uzbūve, kas Adrianam patika: virsraksts, balvu plaukts ar XP cenām, izloze, tops, sēriju balvas.
export default async function PrizesPage() {
  const [me, prizes, top, raffles] = await Promise.all([getMe(), getPrizes(), getWeeklyTop(), getRaffles()]);
  const active = raffles.find((r) => !r.drawn_at);
  const myTickets = active ? await getMyTickets(active.id) : 0;
  const past = raffles.filter((r) => r.drawn_at);

  return (
    <>
      <PageHeader title="Balvas" icon={<Gift weight="fill" size={22} />} />
      <div className="mx-auto w-full max-w-5xl flex-1 overflow-y-auto px-3 py-6 md:px-6">
        <section className="mb-10">
          <h2 className="font-display text-5xl leading-[0.95] font-extrabold md:text-7xl">
            <span className="block">Tu uztaisi.</span>
            <span className="block text-[var(--zale-ink)]">Mēs atsūtām.</span>
          </h2>
          <p className="mt-4 max-w-md text-muted">XP dod uzdevumi, projekti un pasākumi. Iztērē tos šeit. Balva atnāk pa pastu.</p>
          {me && (
            <p className="mt-4 inline-flex items-center gap-2 rounded-[12px] bg-surface px-4 py-3 font-semibold">
              Tev ir <span className="font-display text-2xl font-extrabold text-[var(--saule-ink)]">{me.profile.xp}</span> XP
            </p>
          )}
        </section>

        <section aria-labelledby="plaukts" className="mb-12">
          <h2 id="plaukts" className="mb-4 font-display text-2xl font-bold">
            Balvu plaukts
          </h2>
          <ul className="-mx-3 flex gap-3 overflow-x-auto px-3 pb-2 scroll-snap-x md:mx-0 md:grid md:grid-cols-3 md:overflow-visible md:px-0 lg:grid-cols-4">
            {prizes.map((p, i) => (
              <li key={p.id} data-color={CLUB_COLORS[i % CLUB_COLORS.length]} className="relative flex w-64 shrink-0 flex-col rounded-[20px] bg-accent p-5 text-on-color md:w-auto">
                <span className="absolute top-4 right-4 rounded-full bg-white px-3 py-1 text-sm font-bold text-[#0e1020]">{p.xp_cost} XP</span>
                <PrizeArt title={p.title} className="my-4 h-28" />
                <h3 className="font-display text-xl leading-tight font-extrabold">{p.title}</h3>
                {p.description && <p className="mt-1 text-sm opacity-80">{p.description}</p>}
                <p className="mt-2 text-xs font-semibold opacity-75">
                  {p.stock > 0 ? `Palikuši ${p.stock}` : "Beigusies"}
                  {p.plus_only && ", tikai Vaibo+"}
                </p>
                <div className="mt-auto pt-4">
                  <RedeemButton
                    prizeId={p.id}
                    title={p.title}
                    cost={p.xp_cost}
                    myXp={me ? me.profile.xp : null}
                    soldOut={p.stock <= 0}
                    plusOnly={p.plus_only}
                    isPlus={Boolean(me?.isPlus)}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className="grid gap-6 md:grid-cols-2">
          <section aria-labelledby="izloze" className="rounded-[20px] bg-surface p-5">
            <h2 id="izloze" className="flex items-center gap-2 font-display text-2xl font-bold">
              <Ticket weight="fill" size={24} className="text-[var(--kirsis-ink)]" aria-hidden /> Izloze
            </h2>
            {active ? (
              <>
                <p className="mt-3 font-display text-xl font-bold">{active.prize}</p>
                <p className="text-sm text-muted">Izloze {formatLongDate(active.draw_at)}.</p>
                <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-[12px] bg-raised p-3">
                    <dt className="text-xs text-muted">Dalībnieki</dt>
                    <dd className="font-display text-2xl font-extrabold">{active.entrants}</dd>
                  </div>
                  <div className="rounded-[12px] bg-raised p-3">
                    <dt className="text-xs text-muted">Biļetes</dt>
                    <dd className="font-display text-2xl font-extrabold">{active.tickets}</dd>
                  </div>
                  <div className="rounded-[12px] bg-raised p-3">
                    <dt className="text-xs text-muted">Tavas</dt>
                    <dd className="font-display text-2xl font-extrabold">{myTickets}</dd>
                  </div>
                </dl>
                <p className="mt-3 text-xs text-muted">
                  Biļetes dod uzdevumi un pasākumi. Vaibo+ biedri saņem 2 reizes vairāk. Uzvarētāju nosaka sēkla, ko publicē pēc izlozes, tāpēc katrs var pārbaudīt rezultātu.
                </p>
              </>
            ) : (
              <p className="mt-3 text-muted">Šobrīd izlozes nav. Nākamo paziņosim čatā.</p>
            )}
            {past.length > 0 && (
              <div className="mt-5 border-t border-line/50 pt-4">
                <h3 className="text-sm font-semibold">Izlozes atskaite</h3>
                <ul className="mt-2 space-y-2 text-sm">
                  {past.map((r) => (
                    <li key={r.id}>
                      <span className="font-semibold">{r.prize}</span>: uzvarēja {r.winner ?? "neviens"}, {r.tickets} biļetes.{" "}
                      <code className="font-mono text-xs break-all text-muted">sēkla {r.seed}</code>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          <section aria-labelledby="tops" className="rounded-[20px] bg-surface p-5">
            <h2 id="tops" className="font-display text-2xl font-bold">
              Nedēļas tops
            </h2>
            {top.length === 0 ? (
              <p className="mt-3 text-muted">Šonedēļ XP vēl neviens nav nopelnījis. Esi pirmais.</p>
            ) : (
              <ol className="mt-3 space-y-1">
                {top.map((t, i) => (
                  <li key={t.username} className="flex min-h-11 items-center gap-3 rounded-[12px] px-2 odd:bg-raised/50">
                    <span className="w-6 text-right font-display font-extrabold text-muted">{i + 1}.</span>
                    <Avatar name={t.username} src={t.avatar_url} size={28} />
                    <Link href={`/u/${t.username}`} className="flex-1 truncate font-semibold hover:underline">
                      {t.username}
                    </Link>
                    <span className="font-semibold tabular-nums">{t.xp_week} XP</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <section aria-labelledby="serijas" className="mt-10 mb-6">
          <h2 id="serijas" className="mb-4 font-display text-2xl font-bold">
            Sēriju balvas
          </h2>
          <ul className="grid grid-cols-3 gap-3">
            {STREAK_REWARDS.map((r) => {
              const done = (me?.profile.streak ?? 0) >= r.days;
              return (
                <li key={r.days} className="flex flex-col items-center gap-2 rounded-[20px] bg-surface p-4 text-center">
                  <Sticker sticker={{ slug: r.slug, name: r.name }} size={72} className={done ? "" : "opacity-50 grayscale"} />
                  <p className="font-display text-xl font-extrabold">{r.days} dienas</p>
                  <p className="text-xs text-muted">{done ? "Tev ir" : r.name}</p>
                </li>
              );
            })}
          </ul>
          <p className="mt-3 flex items-center gap-1.5 text-sm text-muted">
            <Sparkle weight="fill" size={14} aria-hidden /> Viens uzdevums dienā uztur sēriju. Izlaid dienu, un sāc no 1.
          </p>
        </section>
      </div>
    </>
  );
}

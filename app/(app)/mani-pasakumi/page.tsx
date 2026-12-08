import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, MapPin } from "@phosphor-icons/react/dist/ssr";
import { PageHeader } from "@/components/shell/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { getMe } from "@/lib/data/me";
import { getMyEvents } from "@/lib/data/events";
import { formatLongDate, formatTime } from "@/lib/format";
import { MascotSlot } from "@/components/ui/MascotSlot";

export const metadata: Metadata = { title: "Mani pasākumi" };

// Biļetes: tavs vārds un vietas numurs vai vieta rindā.
export default async function MyEventsPage() {
  const me = await getMe();
  const events = me ? await getMyEvents() : [];
  // eslint-disable-next-line react-hooks/purity -- servera lapa renderējas vienreiz katram pieprasījumam
  const now = Date.now();
  const upcoming = events.filter((e) => new Date(e.starts_at).getTime() > now);

  return (
    <>
      <PageHeader title="Mani pasākumi" icon={<CalendarCheck weight="fill" size={22} />} />
      <div className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto px-3 py-6 md:px-6">
        {!me ? (
          <div className="rounded-[20px] bg-surface p-8 text-center">
            <p className="font-display text-xl font-bold">Biļetes redz ienākuši lietotāji.</p>
            <ButtonLink href="/ienakt" className="mt-4">
              Ienākt
            </ButtonLink>
          </div>
        ) : upcoming.length === 0 ? (
          <div className="rounded-[20px] bg-surface p-8 text-center">
            <MascotSlot mood="muzika" size={112} className="mx-auto mb-3" />
            <p className="font-display text-xl font-bold">Tev vēl nav biļešu.</p>
            <p className="mt-1 text-muted">Atver grupu, ej uz „pasākumi” un spied „Iekšā”.</p>
            <ButtonLink href="/atklat" className="mt-4">
              Atrast grupu
            </ButtonLink>
          </div>
        ) : (
          <ul className="space-y-4">
            {upcoming.map((e) => {
              const confirmed = e.my_status === "confirmed";
              return (
                <li key={e.id}>
                  <Link href={`/g/${e.club_slug}/pasakumi/${e.id}`} data-color={e.club_color} className="flex overflow-hidden rounded-[20px] bg-accent text-on-color">
                    <div className="min-w-0 flex-1 p-5">
                      <p className="text-sm font-semibold">{e.club_name}</p>
                      <h2 className="mt-1 font-display text-2xl leading-tight font-extrabold">{e.title}</h2>
                      <p className="mt-2 text-sm font-medium">
                        {formatLongDate(e.starts_at)}, {formatTime(e.starts_at)}
                      </p>
                      {e.location && (
                        <p className="mt-1 flex items-center gap-1 text-sm">
                          <MapPin weight="fill" size={14} aria-hidden /> {e.location}
                        </p>
                      )}
                      <p className="mt-3 text-sm font-semibold">{me.profile.username}</p>
                    </div>
                    <div className="flex w-28 shrink-0 flex-col items-center justify-center border-l-2 border-dashed border-on-color/30 p-3 text-center">
                      <span className="text-xs font-semibold">{confirmed ? "Vieta" : "Rindā"}</span>
                      <span className="font-display text-5xl font-extrabold">{e.my_position}</span>
                      <span className="text-xs">no {confirmed ? e.seats : e.waitlist}</span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}

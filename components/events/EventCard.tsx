import Link from "next/link";
import { MapPin } from "@phosphor-icons/react/dist/ssr";
import { SeatMeter } from "@/components/ui/SeatMeter";
import type { EventView } from "@/lib/data/events";
import { formatDate, formatTime } from "@/lib/format";
import { cx } from "@/lib/cx";

// Pasākuma kartīte: viena plakana krāsa (grupas), stūrī atlikušās vietas.
export function EventCard({ event, className, showClub = false }: { event: EventView; className?: string; showClub?: boolean }) {
  const few = event.free > 0 && event.free <= 3;
  return (
    <Link
      href={`/g/${event.club_slug}/pasakumi/${event.id}`}
      data-color={event.club_color}
      className={cx("relative flex flex-col gap-3 rounded-[20px] bg-accent p-5 text-on-color transition-transform active:scale-[0.98]", className)}
    >
      {(few || event.free === 0) && (
        <span className="absolute top-4 right-4 rounded-[8px] bg-on-color px-2 py-1 text-xs font-bold text-[var(--accent)]">
          {event.free === 0 ? "Pilns" : `Palikušas ${event.free}`}
        </span>
      )}
      <p className="text-sm font-semibold opacity-80">
        {formatDate(event.starts_at)}, {formatTime(event.starts_at)}
        {showClub && <span className="block font-medium">{event.club_name}</span>}
      </p>
      <h3 className="pr-16 font-display text-2xl leading-tight font-extrabold">{event.title}</h3>
      {event.location && (
        <p className="flex items-center gap-1 text-sm font-medium opacity-80">
          <MapPin weight="fill" size={14} aria-hidden />
          {event.location}
        </p>
      )}
      <div className="mt-auto pt-2">
        <SeatMeter taken={event.taken} seats={event.seats} waitlist={event.waitlist} onColor />
      </div>
      {event.my_status && (
        <p className="text-sm font-bold">{event.my_status === "confirmed" ? "Tu esi iekšā." : `Tu esi ${event.my_position}. rindā.`}</p>
      )}
    </Link>
  );
}

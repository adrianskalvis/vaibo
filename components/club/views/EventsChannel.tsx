import { EventCard } from "@/components/events/EventCard";
import { NewEventButton } from "@/components/events/NewEventButton";
import { getClubEvents } from "@/lib/data/events";
import type { ClubView } from "@/lib/data/clubs";
import type { Me } from "@/lib/data/me";
import { MascotSlot } from "@/components/ui/MascotSlot";

export async function EventsChannel({ club, me }: { club: ClubView; me: Me | null }) {
  const events = await getClubEvents(club.id);
  const canCreate = Boolean(me && (club.isAdmin || me.profile.is_global_admin));
  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-3 py-4 md:px-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-sm text-muted">{events.length ? `${events.length} tuvākie pasākumi` : ""}</p>
        {canCreate && <NewEventButton clubId={club.id} clubSlug={club.slug} />}
      </div>
      {events.length === 0 ? (
        <div className="rounded-[20px] bg-surface p-8 text-center">
          <MascotSlot mood="muzika" size={112} className="mx-auto mb-3" />
          <p className="font-display text-xl font-bold">Pasākumu vēl nav.</p>
          <p className="mt-1 text-muted">{canCreate ? "Izveido pirmo. Vietu skaits jāiestata uzreiz." : "Kad kapteinis izveidos, tas parādīsies te."}</p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {events.map((e) => (
            <li key={e.id} className="flex">
              <EventCard event={e} className="w-full" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

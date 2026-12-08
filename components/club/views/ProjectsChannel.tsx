import { ShipCard } from "@/components/ships/ShipCard";
import { ShipFormButton } from "@/components/ships/ShipForm";
import { getMyLatestApprovedShip, getShips, getShipsLeftToday } from "@/lib/data/ships";
import { MascotNotice } from "@/components/ui/MascotNotice";
import type { ClubView } from "@/lib/data/clubs";
import type { Me } from "@/lib/data/me";
import { MascotSlot } from "@/components/ui/MascotSlot";

export async function ProjectsChannel({ club, me }: { club: ClubView; me: Me | null }) {
  const canSubmit = Boolean(me && club.isMember);
  const [ships, leftToday, approved] = await Promise.all([
    getShips({ clubSlug: club.slug }),
    canSubmit ? getShipsLeftToday() : null,
    me ? getMyLatestApprovedShip(club.id) : null,
  ]);
  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-3 py-4 md:px-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-sm text-muted">Par apstiprinātu projektu dabū 50 XP un uzlīmi.</p>
        {canSubmit && <ShipFormButton clubId={club.id} leftToday={leftToday} />}
      </div>
      {approved && (
        <MascotNotice
          storageKey={`vaibo:apstiprinats:${approved.id}`}
          mood="mirklis"
          title={`Projekts „${approved.title}” ir apstiprināts`}
          body="Tu dabūji 50 XP. Uzlīmi „Ship it” vari pielīmēt uz vāka savā profilā."
          testId="ship-approved"
          className="mb-4 rounded-[20px]"
        />
      )}
      {ships.length === 0 ? (
        <div className="rounded-[20px] bg-surface p-8 text-center">
          <MascotSlot mood="muzika" size={112} className="mx-auto mb-3" />
          <p className="font-display text-xl font-bold">Projektu vēl nav.</p>
          <p className="mt-1 text-muted">Ieliec savu GitHub saiti. Pirmais dabū uzlīmi &quot;Ship it&quot;.</p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {ships.map((s) => (
            <li key={s.id} className="flex">
              <ShipCard ship={s} className="w-full" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

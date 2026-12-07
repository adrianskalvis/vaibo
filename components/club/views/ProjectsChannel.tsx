import { ShipCard } from "@/components/ships/ShipCard";
import { ShipFormButton } from "@/components/ships/ShipForm";
import { getShips } from "@/lib/data/ships";
import type { ClubView } from "@/lib/data/clubs";
import type { Me } from "@/lib/data/me";

export async function ProjectsChannel({ club, me }: { club: ClubView; me: Me | null }) {
  const ships = await getShips({ clubSlug: club.slug });
  return (
    <div className="mx-auto w-full max-w-4xl flex-1 px-3 py-4 md:px-6">
      <div className="mb-4 flex items-center justify-between gap-2">
        <p className="text-sm text-muted">Par apstiprinātu projektu dabū 50 XP un uzlīmi.</p>
        {me && club.isMember && <ShipFormButton clubId={club.id} />}
      </div>
      {ships.length === 0 ? (
        <div className="rounded-[20px] bg-surface p-8 text-center">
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

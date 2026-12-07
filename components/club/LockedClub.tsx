import { LockSimple } from "@phosphor-icons/react/dist/ssr";
import { JoinButton } from "@/components/club/JoinButton";
import { InviteForm } from "@/components/club/InviteForm";
import { ButtonLink } from "@/components/ui/Button";
import type { ClubView } from "@/lib/data/clubs";

// Privāta grupa nebiedram: tikai nosaukums, biedru skaits un ceļš iekšā.
export function LockedClub({ club, signedIn }: { club: ClubView; signedIn: boolean }) {
  return (
    <div className="grid flex-1 place-items-center p-6">
      <div className="max-w-sm text-center">
        <span className="mx-auto mb-4 grid size-16 place-items-center rounded-[20px] bg-accent text-on-color">
          <LockSimple weight="fill" size={30} />
        </span>
        <h2 className="font-display text-2xl font-extrabold">{club.name}</h2>
        <p className="mt-1 text-muted">Privāta grupa. {club.member_count} biedri.</p>
        <p className="mt-4 text-sm">Saturu redz tikai biedri. Iekšā tiec ar ielūguma kodu vai kapteiņa apstiprinājumu.</p>
        <div className="mt-6 space-y-4">
          {signedIn ? (
            <>
              <JoinButton clubId={club.id} isPrivate hasRequested={club.hasRequested} size="lg" />
              <InviteForm />
            </>
          ) : (
            <ButtonLink href="/ienakt" size="lg">
              Ienākt
            </ButtonLink>
          )}
        </div>
      </div>
    </div>
  );
}

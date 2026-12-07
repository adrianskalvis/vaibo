import { Compass, Gift, Plus, ShieldCheck, SignIn, Sparkle, UserCircle } from "@phosphor-icons/react/dist/ssr";
import { ClubIcon } from "@/components/shell/ClubIcon";
import { RailLink } from "@/components/shell/RailLink";
import type { MyClub } from "@/lib/data/clubs";

interface ServerRailProps {
  clubs: MyClub[];
  guest: boolean;
  username?: string | null;
  isAdmin?: boolean;
}

const roundTile = "grid size-12 place-items-center rounded-[20px] bg-surface transition-[border-radius,background-color,color] duration-200";

// Grupu josla kreisajā malā: tavas grupas, meklēšana, "+". Apakšā balvas, Vaibo+ un profils.
export function ServerRail({ clubs, guest, username, isAdmin }: ServerRailProps) {
  return (
    <nav aria-label="Grupas" className="flex h-full w-[72px] flex-col items-center overflow-y-auto bg-bg py-3 thin-scroll">
      <ul className="flex w-full flex-col gap-2">
        {clubs.map((club) => (
          <RailLink key={club.id} href={`/g/${club.slug}/cats`} match={`/g/${club.slug}`} label={club.name}>
            <ClubIcon name={club.name} color={club.color} locked={club.visibility === "private"} />
          </RailLink>
        ))}
        {clubs.length > 0 && <li className="mx-auto my-1 h-0.5 w-8 rounded-full bg-raised" aria-hidden />}
        <RailLink href="/atklat" match="/atklat" label="Atrast grupas">
          <span className={`${roundTile} text-[var(--zale-ink)] hover:bg-zale hover:text-on-color`}>
            <Compass weight="fill" size={24} />
          </span>
        </RailLink>
        {guest ? (
          <RailLink href="/ienakt" match="/ienakt" label="Ienākt">
            <span className={`${roundTile} hover:bg-saule hover:text-on-color`}>
              <SignIn weight="fill" size={22} />
            </span>
          </RailLink>
        ) : (
          <RailLink href="/jauna-grupa" match="/jauna-grupa" label="Izveidot grupu">
            <span className={`${roundTile} text-[var(--zale-ink)] hover:bg-zale hover:text-on-color`}>
              <Plus weight="bold" size={22} />
            </span>
          </RailLink>
        )}
      </ul>
      <ul className="mt-auto flex w-full flex-col gap-2 pt-4">
        <RailLink href="/balvas" match="/balvas" label="Balvas">
          <span className={`${roundTile} text-[var(--saule-ink)] hover:bg-saule hover:text-on-color`}>
            <Gift weight="fill" size={22} />
          </span>
        </RailLink>
        <RailLink href="/vaibo-plus" match="/vaibo-plus" label="Vaibo+">
          <span className={`${roundTile} text-[var(--plume-ink)] hover:bg-plume hover:text-on-color`}>
            <Sparkle weight="fill" size={22} />
          </span>
        </RailLink>
        {isAdmin && (
          <RailLink href="/admin" match="/admin" label="Administrēšana">
            <span className={`${roundTile} text-[var(--kirsis-ink)] hover:bg-kirsis hover:text-on-color`}>
              <ShieldCheck weight="fill" size={22} />
            </span>
          </RailLink>
        )}
        {username && (
          <RailLink href={`/u/${username}`} match={`/u/${username}`} label="Tavs profils">
            <span className={`${roundTile} hover:bg-debess hover:text-on-color`}>
              <UserCircle weight="fill" size={24} />
            </span>
          </RailLink>
        )}
      </ul>
    </nav>
  );
}

import { BookmarkSimple, ChatsCircle, Code, Compass, Gift, MagnifyingGlass, Plus, ShieldCheck, SignIn, Sparkle, UserCircle, UsersThree } from "@phosphor-icons/react/dist/ssr";
import { SearchButton } from "@/components/search/SearchButton";
import { RailLink } from "@/components/shell/RailLink";
import { ClubRail } from "@/components/shell/rail/ClubRail";
import type { RailClub } from "@/components/shell/rail/types";
import type { RailLayout } from "@/lib/rail/layout";

interface ServerRailProps {
  clubs: RailClub[];
  layout: RailLayout;
  guest: boolean;
  username?: string | null;
  isAdmin?: boolean;
  forumHref: string;
}

const roundTile = "grid size-12 place-items-center rounded-[20px] bg-surface transition-[border-radius,background-color,color] duration-200";

// Grupu josla kreisajā malā: tavas grupas (velkamas, ar mapēm), meklēšana, forums, "+". Apakšā draugi, balvas, Vaibo+ un profils.
export function ServerRail({ clubs, layout, guest, username, isAdmin, forumHref }: ServerRailProps) {
  return (
    <nav aria-label="Grupas" className="flex h-full w-[72px] flex-col items-center overflow-y-auto bg-bg py-3 thin-scroll">
      {clubs.length > 0 && <ClubRail key={clubs.map((c) => c.id).join()} clubs={clubs} initial={layout} />}
      <ul className={clubs.length > 0 ? "mt-2 flex w-full flex-col gap-2" : "flex w-full flex-col gap-2"}>
        {clubs.length > 0 && <li className="mx-auto my-1 h-0.5 w-8 rounded-full bg-raised" aria-hidden />}
        <li className="flex justify-center">
          <SearchButton className={`${roundTile} text-muted hover:rounded-[14px] hover:bg-raised hover:text-text`}>
            <MagnifyingGlass weight="bold" size={22} />
          </SearchButton>
        </li>
        <RailLink href={forumHref} match={forumHref} label="Forums" prefetch>
          <span className={`${roundTile} text-[var(--debess-ink)] hover:bg-debess hover:text-on-color`}>
            <ChatsCircle weight="fill" size={24} />
          </span>
        </RailLink>
        <RailLink href="/compilo" match="/compilo" label="Vaibo Compilo">
          <span className={`${roundTile} text-[var(--plume-ink)] hover:bg-plume hover:text-on-color`}>
            <Code weight="fill" size={24} />
          </span>
        </RailLink>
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
        {!guest && (
          <RailLink href="/draugi" match="/draugi" label="Draugi">
            <span className={`${roundTile} text-[var(--debess-ink)] hover:bg-debess hover:text-on-color`}>
              <UsersThree weight="fill" size={22} />
            </span>
          </RailLink>
        )}
        {!guest && (
          <RailLink href="/saglabatas" match="/saglabatas" label="Saglabātās">
            <span className={`${roundTile} text-[var(--zale-ink)] hover:bg-zale hover:text-on-color`}>
              <BookmarkSimple weight="fill" size={22} />
            </span>
          </RailLink>
        )}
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

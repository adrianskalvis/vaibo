import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import { ClubHeader } from "@/components/club/ClubHeader";
import { LockedClub } from "@/components/club/LockedClub";
import { getChannels, getClub, getClubBase, type ClubView } from "@/lib/data/clubs";
import { getMe, type Me } from "@/lib/data/me";
import type { Channel } from "@/lib/types";
import { getForumHref } from "@/lib/data/forum";
import { CHANNEL_TITLES as TITLES, isChannelSlug } from "@/lib/club-channels";

// Kopīgā daļa kanāla lapām: `g/[slug]/cats` un `g/[slug]/[kanals]` (punkts 34).
// Čatam ir sava mape, lai tā JS nav foruma, pasākumu, projektu un uzdevumu kods (bija vienā gabalā).

export async function channelMetadata(slug: string, kanals: string): Promise<Metadata> {
  const club = await getClub(slug);
  return { title: club ? `${club.name}, ${TITLES[kanals] ?? kanals}` : "Grupa" };
}

export type ChannelContext = { club: ClubView; channels: Channel[]; me: Me | null; header: ReactNode };

// Atgriež kanāla datus un `locked` skatu, ja lietotājs grupu lasīt nedrīkst.
export async function loadChannel(slug: string, kanals: string): Promise<ChannelContext & { locked: ReactNode | null }> {
  if (!isChannelSlug(kanals)) notFound();
  const base = await getClubBase(slug);
  if (!base) notFound();
  const [club, channels, me] = await Promise.all([getClub(slug), getChannels(base.id), getMe()]);
  if (!club) notFound();
  // Forums ir tikai galvenajā grupā (punkts 29). Vecā grupas foruma adrese ved uz galveno forumu ar grupas birku.
  if (kanals === "forums" && !club.is_main) permanentRedirect((await getForumHref(club)) ?? "/");
  // Kanāls "uzdevumi" ir tikai klasēm (migrācija v22).
  if (kanals === "uzdevumi" && club.kind !== "class" && club.canRead) notFound();
  const header = <ClubHeader club={club} channels={channels} kanals={kanals} title={TITLES[kanals]} subtitle={club.description ?? undefined} />;
  const locked = club.canRead ? null : (
    <>
      {header}
      <LockedClub club={club} signedIn={Boolean(me)} />
    </>
  );
  return { club, channels, me, header, locked };
}

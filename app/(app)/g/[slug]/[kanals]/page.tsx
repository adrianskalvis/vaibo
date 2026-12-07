import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ClubHeader } from "@/components/club/ClubHeader";
import { LockedClub } from "@/components/club/LockedClub";
import { ChatChannel } from "@/components/club/views/ChatChannel";
import { ForumChannel } from "@/components/club/views/ForumChannel";
import { EventsChannel } from "@/components/club/views/EventsChannel";
import { ProjectsChannel } from "@/components/club/views/ProjectsChannel";
import { getChannels, getClub } from "@/lib/data/clubs";
import { getMe } from "@/lib/data/me";
import type { ForumSort } from "@/lib/data/forum";

const TITLES: Record<string, string> = { cats: "čats", forums: "forums", pasakumi: "pasākumi", projekti: "projekti" };
const SORTS: ForumSort[] = ["aktivas", "jaunas", "balsis"];

export async function generateMetadata({ params }: PageProps<"/g/[slug]/[kanals]">): Promise<Metadata> {
  const { slug, kanals } = await params;
  const club = await getClub(slug);
  return { title: club ? `${club.name}, ${TITLES[kanals] ?? kanals}` : "Grupa" };
}

export default async function ChannelPage({ params, searchParams }: PageProps<"/g/[slug]/[kanals]">) {
  const { slug, kanals } = await params;
  if (!(kanals in TITLES)) notFound();
  const sp = await searchParams;
  const club = await getClub(slug);
  if (!club) notFound();
  const [channels, me] = await Promise.all([getChannels(club.id), getMe()]);
  const header = <ClubHeader club={club} channels={channels} kanals={kanals} title={TITLES[kanals]} subtitle={club.description ?? undefined} />;

  if (!club.canRead) {
    return (
      <>
        {header}
        <LockedClub club={club} signedIn={Boolean(me)} />
      </>
    );
  }

  const sort = SORTS.find((s) => s === sp.sort) ?? "aktivas";
  const tag = typeof sp.birka === "string" ? sp.birka : undefined;

  return (
    <>
      {header}
      {kanals === "cats" && <ChatChannel club={club} channels={channels} me={me} />}
      {kanals === "forums" && <ForumChannel club={club} me={me} sort={sort} tag={tag} />}
      {kanals === "pasakumi" && <EventsChannel club={club} me={me} />}
      {kanals === "projekti" && <ProjectsChannel club={club} me={me} />}
    </>
  );
}

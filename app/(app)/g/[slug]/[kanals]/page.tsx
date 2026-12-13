import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { ClubHeader } from "@/components/club/ClubHeader";
import { LockedClub } from "@/components/club/LockedClub";
import { ChatChannel } from "@/components/club/views/ChatChannel";
import { ForumChannel } from "@/components/club/views/ForumChannel";
import { EventsChannel } from "@/components/club/views/EventsChannel";
import { ProjectsChannel } from "@/components/club/views/ProjectsChannel";
import { AssignmentsChannel } from "@/components/club/views/AssignmentsChannel";
import { getChannels, getClub } from "@/lib/data/clubs";
import { getMe } from "@/lib/data/me";
import { getForumHref } from "@/lib/data/forum";
import { parseForumFilter } from "@/lib/forum-filter";

const TITLES: Record<string, string> = { cats: "čats", forums: "forums", pasakumi: "pasākumi", projekti: "projekti", uzdevumi: "uzdevumi" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
  // Forums ir tikai galvenajā grupā (punkts 29). Vecā grupas foruma adrese ved uz galveno forumu ar grupas birku.
  if (kanals === "forums" && !club.is_main) permanentRedirect((await getForumHref(club)) ?? "/");
  // Kanāls "uzdevumi" ir tikai klasēm (migrācija v22).
  if (kanals === "uzdevumi" && club.kind !== "class" && club.canRead) notFound();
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

  const focusId = typeof sp.u === "string" && UUID.test(sp.u) ? sp.u : undefined;

  return (
    <>
      {header}
      {kanals === "cats" && <ChatChannel club={club} channels={channels} me={me} />}
      {kanals === "forums" && <ForumChannel club={club} me={me} filter={parseForumFilter(sp)} />}
      {kanals === "pasakumi" && <EventsChannel club={club} me={me} />}
      {kanals === "projekti" && <ProjectsChannel club={club} me={me} />}
      {kanals === "uzdevumi" && <AssignmentsChannel club={club} me={me} focusId={focusId} classroomFailed={sp.classroom === "kluda"} />}
    </>
  );
}

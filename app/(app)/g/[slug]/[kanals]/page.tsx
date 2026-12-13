import type { Metadata } from "next";
import { Suspense } from "react";
import { AppLoading } from "@/components/ui/AppLoading";
import { notFound, permanentRedirect } from "next/navigation";
import { ClubHeader } from "@/components/club/ClubHeader";
import { LockedClub } from "@/components/club/LockedClub";
import { ChatChannel } from "@/components/club/views/ChatChannel";
import { ForumChannel } from "@/components/club/views/ForumChannel";
import { EventsChannel } from "@/components/club/views/EventsChannel";
import { ProjectsChannel } from "@/components/club/views/ProjectsChannel";
import { AssignmentsChannel } from "@/components/club/views/AssignmentsChannel";
import { getChannels, getClub, getClubBase, type ClubView } from "@/lib/data/clubs";
import { getMe, type Me } from "@/lib/data/me";
import type { Channel } from "@/lib/types";
import { getForumHref } from "@/lib/data/forum";
import { parseForumFilter } from "@/lib/forum-filter";
import { CHANNEL_TITLES as TITLES, isChannelSlug } from "@/lib/club-channels";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: PageProps<"/g/[slug]/[kanals]">): Promise<Metadata> {
  const { slug, kanals } = await params;
  const club = await getClub(slug);
  return { title: club ? `${club.name}, ${TITLES[kanals] ?? kanals}` : "Grupa" };
}

export default async function ChannelPage({ params, searchParams }: PageProps<"/g/[slug]/[kanals]">) {
  const { slug, kanals } = await params;
  if (!isChannelSlug(kanals)) notFound();
  const sp = await searchParams;
  const base = await getClubBase(slug);
  if (!base) notFound();
  const [club, channels, me] = await Promise.all([getClub(slug), getChannels(base.id), getMe()]);
  if (!club) notFound();
  // Forums ir tikai galvenajā grupā (punkts 29). Vecā grupas foruma adrese ved uz galveno forumu ar grupas birku.
  if (kanals === "forums" && !club.is_main) permanentRedirect((await getForumHref(club)) ?? "/");
  // Kanāls "uzdevumi" ir tikai klasēm (migrācija v22).
  if (kanals === "uzdevumi" && club.kind !== "class" && club.canRead) notFound();
  const header = <ClubHeader club={club} channels={channels} kanals={kanals} title={TITLES[kanals]} subtitle={club.description ?? undefined} />;

  if (!club.canRead) {
    return (
      <>
        {header}
        <LockedClub club={club} signedIn={Boolean(me)} />
      </>
    );
  }

  // Kanāla saturs straumējas aiz Suspense: grupas josla un virsraksts ir redzami uzreiz (punkts 34).
  // loading.tsx te netiek lietots, jo tas aptvertu arī tēmas lapu [id], un neesoša tēma dotu 200, ne 404.
  // Čats ir pirmajā HTML daļā bez Suspense: pirmais ziņas attēls ir lielākais elements (LCP), un pārlūks
  // to sāk lādēt pirms JS. Aiz Suspense tas atnāca straumes beigās, un telefonā LCP bija 5,2 s.
  const body = <ChannelBody kanals={kanals} club={club} channels={channels} me={me} sp={sp} />;
  return (
    <>
      {header}
      {kanals === "cats" ? body : <Suspense fallback={<AppLoading />}>{body}</Suspense>}
    </>
  );
}

type ChannelBodyProps = {
  kanals: string;
  club: ClubView;
  channels: Channel[];
  me: Me | null;
  sp: Awaited<PageProps<"/g/[slug]/[kanals]">["searchParams"]>;
};

function ChannelBody({ kanals, club, channels, me, sp }: ChannelBodyProps) {
  const focusId = typeof sp.u === "string" && UUID.test(sp.u) ? sp.u : undefined;
  return (
    <>
      {kanals === "cats" && <ChatChannel club={club} channels={channels} me={me} />}
      {kanals === "forums" && <ForumChannel club={club} me={me} filter={parseForumFilter(sp)} />}
      {kanals === "pasakumi" && <EventsChannel club={club} me={me} />}
      {kanals === "projekti" && <ProjectsChannel club={club} me={me} />}
      {kanals === "uzdevumi" && <AssignmentsChannel club={club} me={me} focusId={focusId} classroomFailed={sp.classroom === "kluda"} />}
    </>
  );
}

import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { AppLoading } from "@/components/ui/AppLoading";
import { ForumChannel } from "@/components/club/views/ForumChannel";
import { EventsChannel } from "@/components/club/views/EventsChannel";
import { ProjectsChannel } from "@/components/club/views/ProjectsChannel";
import { AssignmentsChannel } from "@/components/club/views/AssignmentsChannel";
import { channelMetadata, loadChannel, type ChannelContext } from "@/components/club/channel-page";
import { parseForumFilter } from "@/lib/forum-filter";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function generateMetadata({ params }: PageProps<"/g/[slug]/[kanals]">): Promise<Metadata> {
  const { slug, kanals } = await params;
  return channelMetadata(slug, kanals);
}

// Forums, pasākumi, projekti un uzdevumi. Čats ir savā mapē `g/[slug]/cats` (punkts 34).
export default async function ChannelPage({ params, searchParams }: PageProps<"/g/[slug]/[kanals]">) {
  const { slug, kanals } = await params;
  // `cats` šeit nonāk tikai tad, ja mape `cats` pazustu. Tad labāk 404 nekā čats bez sava koda.
  if (kanals === "cats") notFound();
  const ctx = await loadChannel(slug, kanals);
  if (ctx.locked) return ctx.locked;
  const sp = await searchParams;
  // Kanāla saturs straumējas aiz Suspense: grupas josla un virsraksts ir redzami uzreiz (punkts 34).
  // loading.tsx te netiek lietots, jo tas aptvertu arī tēmas lapu [id], un neesoša tēma dotu 200, ne 404.
  return (
    <>
      {ctx.header}
      <Suspense fallback={<AppLoading />}>
        <ChannelBody kanals={kanals} ctx={ctx} sp={sp} />
      </Suspense>
    </>
  );
}

type ChannelBodyProps = {
  kanals: string;
  ctx: ChannelContext;
  sp: Awaited<PageProps<"/g/[slug]/[kanals]">["searchParams"]>;
};

function ChannelBody({ kanals, ctx: { club, me }, sp }: ChannelBodyProps) {
  const focusId = typeof sp.u === "string" && UUID.test(sp.u) ? sp.u : undefined;
  return (
    <>
      {kanals === "forums" && <ForumChannel club={club} me={me} filter={parseForumFilter(sp)} />}
      {kanals === "pasakumi" && <EventsChannel club={club} me={me} />}
      {kanals === "projekti" && <ProjectsChannel club={club} me={me} />}
      {kanals === "uzdevumi" && <AssignmentsChannel club={club} me={me} focusId={focusId} classroomFailed={sp.classroom === "kluda"} />}
    </>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { z } from "zod";
import { ArrowLeft, MapPin, CalendarDots } from "@phosphor-icons/react/dist/ssr";
import { ClubHeader } from "@/components/club/ClubHeader";
import { LockedClub } from "@/components/club/LockedClub";
import { VoteButtons } from "@/components/forum/VoteButtons";
import { CommentForm } from "@/components/forum/CommentForm";
import { ForumItemMenu } from "@/components/forum/ForumItemMenu";
import { EmojiReactions } from "@/components/emoji/EmojiReactions";
import { GifImage } from "@/components/gif/GifImage";
import { AttachmentView } from "@/components/files/AttachmentView";
import { RichText } from "@/components/code/RichText";
import { RegisterPanel } from "@/components/events/RegisterPanel";
import { Avatar } from "@/components/ui/Avatar";
import { UserLink } from "@/components/profile/UserLink";
import { ButtonLink } from "@/components/ui/Button";
import { getChannels, getClub, getMainClubSlug } from "@/lib/data/clubs";
import { getMe, type Me } from "@/lib/data/me";
import { getTopic, getTopicClubTags } from "@/lib/data/forum";
import { GroupTagChip } from "@/components/forum/GroupTagChip";
import { getEvent } from "@/lib/data/events";
import type { ClubView } from "@/lib/data/clubs";
import { formatLongDate, formatTime, timeAgo } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/g/[slug]/[kanals]/[id]">): Promise<Metadata> {
  const { kanals, id } = await params;
  if (!z.uuid().safeParse(id).success) return {};
  if (kanals === "forums") return { title: (await getTopic(id))?.post.title ?? "Tēma" };
  if (kanals === "pasakumi") return { title: (await getEvent(id))?.title ?? "Pasākums" };
  return {};
}

export default async function DetailPage({ params }: PageProps<"/g/[slug]/[kanals]/[id]">) {
  const { slug, kanals, id } = await params;
  if (!["forums", "pasakumi"].includes(kanals) || !z.uuid().safeParse(id).success) notFound();
  const club = await getClub(slug);
  if (!club) notFound();
  // Vecā tēmas adrese grupā ved uz to pašu tēmu galvenajā forumā (punkts 29, tēmas ID nemainās).
  if (kanals === "forums" && !club.is_main) permanentRedirect(`/g/${await getMainClubSlug()}/forums/${id}`);
  const [channels, me] = await Promise.all([getChannels(club.id), getMe()]);
  const title = kanals === "forums" ? "forums" : "pasākumi";
  const header = <ClubHeader club={club} channels={channels} kanals={kanals} title={title} />;
  if (!club.canRead) {
    return (
      <>
        {header}
        <LockedClub club={club} signedIn={Boolean(me)} />
      </>
    );
  }
  return (
    <>
      {header}
      <div className="mx-auto w-full max-w-3xl flex-1 px-3 py-4 md:px-6">
        <Link href={`/g/${slug}/${kanals}`} className="mb-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-muted hover:text-text">
          <ArrowLeft size={16} weight="bold" aria-hidden />
          Atpakaļ
        </Link>
        {kanals === "forums" ? <Topic id={id} club={club} me={me} /> : <EventDetail id={id} me={me} />}
      </div>
    </>
  );
}

async function Topic({ id, club, me }: { id: string; club: ClubView; me: Me | null }) {
  const [data, clubTags] = await Promise.all([getTopic(id), getTopicClubTags(id)]);
  if (!data || data.post.club_id !== club.id) notFound();
  const { post, comments, reactions, gifs, attachments, saved } = data;
  const postFile = post.attachment_id ? attachments[post.attachment_id] : undefined;
  const postGif = post.gif_id ? gifs[post.gif_id] : undefined;
  const canWrite = Boolean(me && club.isMember);
  const path = `/g/${club.slug}/forums/${post.id}`;
  // Datubāze (rpc_delete_*) pārbauda to pašu. Poga tikai nerāda to, kas tik un tā tiktu atteikts.
  const moderator = Boolean(me && (club.isAdmin || me.profile.is_global_admin));
  const canDelete = (authorId: string | null) => Boolean(me && (moderator || authorId === me.id));
  const menuClub = { id: club.id, slug: club.slug, isPrivate: club.visibility !== "public" };
  const menuFor = (kind: "post" | "comment", itemId: string, authorId: string | null, body: string) =>
    me && (
      <ForumItemMenu
        kind={kind}
        id={itemId}
        postId={post.id}
        body={body}
        path={path}
        club={menuClub}
        mine={authorId === me.id}
        canDelete={canDelete(authorId)}
        canWrite={canWrite}
        saved={saved.includes(itemId)}
      />
    );
  return (
    <article>
      <div className="flex gap-3 rounded-[20px] bg-surface p-4 md:p-5">
        <VoteButtons postId={post.id} score={post.score} myVote={post.my_vote} canVote={canWrite} />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-2 text-sm text-muted">
            <UserLink username={post.author} label={post.author} className="shrink-0 rounded-full">
              <Avatar name={post.author} src={post.avatar_url} userId={post.author_id ?? undefined} size={24} />
            </UserLink>
            <UserLink username={post.author} className="font-semibold text-text hover:underline">
              {post.author}
            </UserLink>
            {timeAgo(post.created_at)}
            {post.edited_at && <span className="text-xs">(labots)</span>}
          </p>
          <h1 className="mt-2 font-display text-2xl leading-tight font-extrabold md:text-3xl">{post.title}</h1>
          <RichText text={post.body} className="mt-3" />
          {postGif && <GifImage gif={postGif} className="mt-3" />}
          {postFile && <AttachmentView attachment={postFile} />}
          <EmojiReactions kind="post" targetId={post.id} initial={reactions.post} canReact={canWrite} />
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {clubTags.map((g) => (
              <GroupTagChip key={g.slug} tag={g} href={`/g/${club.slug}/forums?grupa=${encodeURIComponent(g.slug)}`} size="sm" />
            ))}
            {(post.tags ?? []).map((t: string) => (
              <span key={t} className="rounded-[8px] bg-raised px-2 py-1 text-xs font-medium">
                {t}
              </span>
            ))}
            <span className="flex-1" />
            {menuFor("post", post.id, post.author_id, post.body)}
          </div>
        </div>
      </div>

      <h2 id="atbildes" className="mt-6 mb-3 scroll-mt-20 font-display text-lg font-bold">
        {comments.length} {comments.length === 1 ? "atbilde" : "atbildes"}
      </h2>
      <ol className="space-y-2">
        {comments.map((c) => (
          <li key={c.id} id={`atbilde-${c.id}`} className="scroll-mt-20 rounded-[20px] bg-surface p-4">
            {/* Telefonā segvārds saīsinās, lai izvēlnes poga ietilpst 390 px rindā. */}
            <p className="flex min-w-0 items-center gap-2 text-sm text-muted">
              <UserLink username={c.author} label={c.author} className="shrink-0 rounded-full">
                <Avatar name={c.author} src={c.avatar_url} userId={c.author_id ?? undefined} size={24} />
              </UserLink>
              <UserLink username={c.author} className="min-w-0 truncate font-semibold text-text hover:underline">
                {c.author}
              </UserLink>
              <span className="shrink-0 whitespace-nowrap">
                {timeAgo(c.created_at)}
                {c.edited_at && " (labots)"}
              </span>
              <span className="flex-1" />
              {menuFor("comment", c.id, c.author_id, c.body)}
            </p>
            {c.body && <RichText text={c.body} className="mt-2" />}
            {c.gif_id && gifs[c.gif_id] && <GifImage gif={gifs[c.gif_id]} className="mt-2" />}
            {c.attachment_id && attachments[c.attachment_id] && <AttachmentView attachment={attachments[c.attachment_id]} />}
            <EmojiReactions kind="comment" targetId={c.id} initial={reactions.comments[c.id] ?? []} canReact={canWrite} />
          </li>
        ))}
      </ol>
      <div className="mt-4">
        {canWrite ? (
          <CommentForm postId={post.id} clubId={club.id} path={path} />
        ) : me ? (
          <p className="rounded-[20px] bg-surface p-4 text-sm text-muted">Atbildēt var grupas biedri. Spied &quot;Iekšā&quot; grupas joslā.</p>
        ) : (
          <div className="flex flex-wrap items-center gap-3 rounded-[20px] bg-surface p-4">
            <p className="text-sm">Zini atbildi? Ienāc un uzraksti.</p>
            <ButtonLink href="/ienakt" size="sm">
              Ienākt
            </ButtonLink>
          </div>
        )}
      </div>
    </article>
  );
}

async function EventDetail({ id, me }: { id: string; me: Me | null }) {
  const event = await getEvent(id);
  if (!event) notFound();
  return (
    <article className="space-y-4">
      <div data-color={event.club_color} className="rounded-[20px] bg-accent p-6 text-on-color md:p-8">
        <p className="flex items-center gap-1.5 font-semibold">
          <CalendarDots weight="fill" size={16} aria-hidden />
          {formatLongDate(event.starts_at)}, {formatTime(event.starts_at)}
        </p>
        <h1 className="mt-2 font-display text-3xl leading-tight font-extrabold md:text-5xl">{event.title}</h1>
        {event.location && (
          <p className="mt-3 flex items-center gap-1.5 font-medium">
            <MapPin weight="fill" size={16} aria-hidden />
            {event.location}
          </p>
        )}
      </div>
      <RegisterPanel
        eventId={event.id}
        seats={event.seats}
        taken={event.taken}
        waitlist={event.waitlist}
        myStatus={event.my_status}
        myPosition={event.my_position}
        signedIn={Boolean(me)}
        // eslint-disable-next-line react-hooks/purity -- servera lapa renderējas vienreiz katram pieprasījumam
        notOpen={!me?.isPlus && new Date(event.opens_at).getTime() > Date.now()}
      />
      {event.description && (
        <section className="rounded-[20px] bg-surface p-5">
          <h2 className="mb-2 font-display text-lg font-bold">Ko darīsim</h2>
          <p className="whitespace-pre-wrap">{event.description}</p>
        </section>
      )}
    </article>
  );
}

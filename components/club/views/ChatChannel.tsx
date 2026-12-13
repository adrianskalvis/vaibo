import { preload } from "react-dom";
import { ChatView } from "@/components/chat/ChatView";
import { EAGER_TAIL } from "@/lib/data/chat-types";
import { isImageMime } from "@/lib/files/inspect";
import { ButtonLink } from "@/components/ui/Button";
import { JoinButton } from "@/components/club/JoinButton";
import { GroupWelcome } from "@/components/club/GroupWelcome";
import { getAllStickers, getChatData, getMyStickerIds } from "@/lib/data/chat";
import type { ClubView } from "@/lib/data/clubs";
import type { Me } from "@/lib/data/me";
import type { Channel } from "@/lib/types";

// Pirmā ekrāna attēli (pēdējās ziņas) kā <link rel="preload"> lapas galvā: pārlūks tos pieprasa,
// pirms nonāk līdz ziņu sarakstam un pirms JS. Telefonā tas ir lielākais elements (LCP, punkts 34).
function preloadTailImages(data: Awaited<ReturnType<typeof getChatData>>) {
  for (const m of data.messages.slice(-EAGER_TAIL)) {
    const file = m.attachment_id && !m.deleted_at ? data.attachments[m.attachment_id] : null;
    if (file?.url && isImageMime(file.mime_type)) preload(file.url, { as: "image", fetchPriority: "high", referrerPolicy: "no-referrer" });
  }
}

// Čats ir ienākušiem. Viesis publiskā grupā lasa forumu un pasākumus.
export async function ChatChannel({ club, channels, me }: { club: ClubView; channels: Channel[]; me: Me | null }) {
  const chat = channels.find((c) => c.kind === "chat");
  if (!me) {
    return (
      <div className="grid flex-1 place-items-center p-6 text-center">
        <div className="max-w-sm">
          <p className="font-display text-2xl font-extrabold">Čats ir grupas biedriem.</p>
          <p className="mt-2 text-muted">Forumu un pasākumus vari lasīt arī bez konta.</p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <ButtonLink href="/ienakt" size="lg">
              Ienākt
            </ButtonLink>
            <ButtonLink href={`/g/${club.slug}/forums`} size="lg" variant="secondary">
              Uz forumu
            </ButtonLink>
          </div>
        </div>
      </div>
    );
  }
  if (!chat) return <p className="p-6 text-muted">Šai grupai vēl nav čata.</p>;

  const [data, stickers, mine] = await Promise.all([getChatData(chat.id), getAllStickers(), getMyStickerIds()]);
  preloadTailImages(data);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {!club.isMember && (
        <div className="flex flex-wrap items-center justify-between gap-3 bg-surface px-4 py-3">
          <p className="text-sm">Čatā raksta grupas biedri. Spied &quot;{club.visibility === "private" ? "Pieteikties" : "Iekšā"}&quot;, lai pievienotos.</p>
          <JoinButton clubId={club.id} isPrivate={club.visibility === "private"} hasRequested={club.hasRequested} size="sm" />
        </div>
      )}
      {club.isMember && <GroupWelcome clubId={club.id} clubName={club.name} joinedAt={club.joinedAt} />}
      <ChatView
        channelId={chat.id}
        clubId={club.id}
        clubSlug={club.slug}
        clubPrivate={club.visibility !== "public"}
        channelName={chat.name}
        loadedAt={data.loadedAt}
        initialMessages={data.messages}
        initialExtras={data.extras}
        initialPins={data.pins}
        initialSavedIds={data.savedIds}
        initialAuthors={data.authors}
        initialReactions={data.reactions}
        initialEmojiReactions={data.emojiReactions}
        initialGifs={data.gifs}
        initialAttachments={data.attachments}
        stickers={stickers}
        myStickerIds={mine}
        me={{ id: me.id, username: me.profile.username, isAdmin: club.isAdmin || me.profile.is_global_admin, isPlus: me.isPlus, avatarUrl: me.profile.avatar_url }}
        canWrite={club.isMember}
      />
    </div>
  );
}

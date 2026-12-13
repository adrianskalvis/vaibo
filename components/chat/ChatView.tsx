"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PushPin } from "@phosphor-icons/react";
import { SearchPanel } from "@/components/chat/SearchPanel";
import { Composer, type SentMessage } from "@/components/chat/Composer";
import { MessageRow, type ForwardedView, type RowActions } from "@/components/chat/MessageRow";
import type { ContentParts } from "@/components/chat/MessageContent";
import { PinnedSheet } from "@/components/chat/PinnedSheet";
import { SelectionBar } from "@/components/chat/SelectionBar";
import { ForwardSheet } from "@/components/messages/ForwardSheet";
import { PENDING_ID_PREFIX } from "@/components/emoji/EmojiReactions";
import { ATTACHMENT_COLUMNS, signAttachments, type Attachment } from "@/lib/files/attachment";
import { toggleEmojiReaction } from "@/lib/actions/reactions";
import { DEFAULT_QUICK } from "@/lib/emoji";
import { rememberEmoji, useRecentEmoji } from "@/lib/emoji/recent";
import { useBrowserClient } from "@/lib/supabase/client";
import { deleteMessage, toggleReaction } from "@/lib/actions/chat";
import { editMessage, forwardMessages, setPinned, toggleSaved } from "@/lib/actions/messages";
import { copyText, messageLink, toggleSelection } from "@/lib/messages/menu";
import { plural } from "@/lib/format";
import { EAGER_TAIL, MESSAGE_COLUMNS, type ChatAuthor, type ChatEmojiReaction, type ChatMessage, type ChatReaction } from "@/lib/data/chat-types";
import type { Gif } from "@/lib/gif";
import type { Sticker } from "@/lib/types";

interface ChatViewProps {
  channelId: string;
  clubId: string;
  clubSlug: string;
  clubPrivate: boolean;
  channelName: string;
  // Servera laiks pirms ziņu ielādes. Tukšā kanālā no tā ielasa ziņas, kas atnāca, kamēr lapa ielādējās.
  loadedAt: string;
  initialMessages: ChatMessage[];
  // Pārsūtīto ziņu oriģināli un piespraustās ziņas ārpus pēdējām 60.
  initialExtras: Record<string, ChatMessage>;
  initialPins: string[];
  initialSavedIds: string[];
  initialAuthors: Record<string, ChatAuthor>;
  initialReactions: ChatReaction[];
  initialEmojiReactions: ChatEmojiReaction[];
  initialGifs: Record<string, Gif>;
  initialAttachments: Record<string, Attachment>;
  stickers: Sticker[];
  myStickerIds: string[];
  me: { id: string; username: string; isAdmin: boolean; isPlus: boolean; avatarUrl: string | null } | null;
  canWrite: boolean;
}

// Cik ziņu ielasa pēc abonēšanas, ja tās atnāca, kamēr lapa ielādējās.
const CATCH_UP_LIMIT = 50;
const GROUP_GAP_MS = 5 * 60 * 1000;
const NEAR_BOTTOM_PX = 200;
const NOTICE_MS = 3000;
const HIGHLIGHT_MS = 2500;
const dayFmt = new Intl.DateTimeFormat("lv-LV", { day: "numeric", month: "long" });
const QUICK_COUNT = 3;

const sameEmoji = (a: Pick<ChatEmojiReaction, "message_id" | "user_id" | "emoji">, b: Pick<ChatEmojiReaction, "message_id" | "user_id" | "emoji">) =>
  a.message_id === b.message_id && a.user_id === b.user_id && a.emoji === b.emoji;

export function ChatView(props: ChatViewProps) {
  const { channelId, clubId, clubSlug, clubPrivate, channelName, stickers, myStickerIds, me, canWrite, loadedAt } = props;
  const [messages, setMessages] = useState(props.initialMessages);
  const [authors, setAuthors] = useState(props.initialAuthors);
  const [reactions, setReactions] = useState(props.initialReactions);
  const [emojiReactions, setEmojiReactions] = useState(props.initialEmojiReactions);
  const [gifs, setGifs] = useState(props.initialGifs);
  const gifsRef = useRef(gifs);
  const [attachments, setAttachments] = useState(props.initialAttachments);
  const attachmentsRef = useRef(attachments);
  const [reactError, setReactError] = useState<string | null>(null);
  const recent = useRecentEmoji();
  const quick = useMemo(() => [...new Set([...recent, ...DEFAULT_QUICK])].slice(0, QUICK_COUNT), [recent]);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [searchQuery, setSearchQuery] = useState<string | null>(null);
  const [extras, setExtras] = useState(props.initialExtras);
  const extrasRef = useRef(extras);
  const [pins, setPins] = useState(props.initialPins);
  const [saved, setSaved] = useState(() => new Set(props.initialSavedIds));
  // null: parastais režīms. Masīvs: atzīmēšanas režīms ar atzīmēto ziņu ID.
  const [selection, setSelection] = useState<string[] | null>(null);
  const [forwardIds, setForwardIds] = useState<string[] | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [pinsOpen, setPinsOpen] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const authorsRef = useRef(authors);
  const messageIdsRef = useRef(new Set<string>());
  const lastCreatedRef = useRef<string>(loadedAt);
  useEffect(() => {
    messageIdsRef.current = new Set(messages.map((m) => m.id));
    lastCreatedRef.current = messages.at(-1)?.created_at ?? loadedAt;
  }, [messages, loadedAt]);
  useEffect(() => {
    authorsRef.current = authors;
  }, [authors]);
  useEffect(() => {
    gifsRef.current = gifs;
  }, [gifs]);
  useEffect(() => {
    attachmentsRef.current = attachments;
  }, [attachments]);
  useEffect(() => {
    extrasRef.current = extras;
  }, [extras]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), NOTICE_MS);
    return () => clearTimeout(t);
  }, [notice]);
  const stickerById = useMemo(() => new Map(stickers.map((s) => [s.id, s])), [stickers]);
  const myStickers = useMemo(() => stickers.filter((s) => myStickerIds.includes(s.id)), [stickers, myStickerIds]);

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => listRef.current?.scrollTo({ top: 0 }));
  }, []);

  useEffect(scrollToEnd, [scrollToEnd]);

  // Realtime: jaunas ziņas, labojumi, reakcijas. Klients ielādējas pēc lapas (lib/supabase/client.ts).
  const sb = useBrowserClient();
  useEffect(() => {
    if (!sb) return;
    const ensureAuthor = async (authorId: string) => {
      if (authorsRef.current[authorId]) return;
      const { data } = await sb.from("profiles").select("username, avatar_url, plus_until").eq("id", authorId).maybeSingle();
      if (!data) return;
      setAuthors((prev) => ({
        ...prev,
        [authorId]: {
          username: data.username,
          avatar_url: data.avatar_url,
          is_plus: Boolean(data.plus_until && new Date(data.plus_until) > new Date()),
        },
      }));
    };
    // Svešas ziņas GIF: izmēri un nosaukums no giphy_gifs (ierakstā ir tikai ID).
    const ensureGif = async (gifId: string | null) => {
      if (!gifId || gifsRef.current[gifId]) return;
      const { data } = await sb.from("giphy_gifs").select("id, title, width, height").eq("id", gifId).maybeSingle();
      if (data) setGifs((prev) => ({ ...prev, [gifId]: data as Gif }));
    };
    // Svešas ziņas fails: rindu un parakstītu saiti dod RLS un Storage politika (tikai grupas lasītājiem).
    const ensureAttachment = async (attachmentId: string | null) => {
      if (!attachmentId || attachmentsRef.current[attachmentId]) return;
      const { data } = await sb.from("attachments").select(ATTACHMENT_COLUMNS).eq("id", attachmentId).maybeSingle();
      if (!data) return;
      const signed = await signAttachments(sb, [data as Omit<Attachment, "url">]);
      setAttachments((prev) => ({ ...prev, ...signed }));
    };
    // Pārsūtītas ziņas oriģināls citā kanālā: RLS atdod to tikai tam, kurš drīkst to lasīt.
    const ensureOriginal = async (id: string | null) => {
      if (!id || messageIdsRef.current.has(id) || extrasRef.current[id]) return;
      const { data } = await sb.from("messages").select(MESSAGE_COLUMNS).eq("id", id).maybeSingle();
      if (!data) return;
      const original = data as ChatMessage;
      setExtras((prev) => ({ ...prev, [id]: original }));
      void ensureAuthor(original.author_id);
      void ensureGif(original.gif_id);
      void ensureAttachment(original.attachment_id);
    };
    const addMessage = (msg: ChatMessage) => {
      setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
      void ensureAuthor(msg.author_id);
      void ensureGif(msg.gif_id);
      void ensureAttachment(msg.attachment_id);
      void ensureOriginal(msg.forwarded_from);
      const list = listRef.current;
      if (list && Math.abs(list.scrollTop) < NEAR_BOTTOM_PX) scrollToEnd();
    };
    // Ziņas, kas atnāca starp servera renderēšanu un abonēšanu: tās Realtime vairs neatsūtīs.
    const catchUp = async () => {
      // gte: ziņa ar tieši tādu pašu laiku netiek izlaista. Jau zināmās addMessage atmet pēc id.
      const since = lastCreatedRef.current;
      const { data } = await sb
        .from("messages")
        .select(MESSAGE_COLUMNS)
        .eq("channel_id", channelId)
        .gte("created_at", since)
        .order("created_at")
        .limit(CATCH_UP_LIMIT);
      for (const row of (data ?? []) as ChatMessage[]) addMessage(row);
    };
    const channel = sb
      .channel(`chat:${channelId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `channel_id=eq.${channelId}` }, (payload: { new: unknown; old: unknown }) => {
        addMessage(payload.new as ChatMessage);
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `channel_id=eq.${channelId}` }, (payload: { new: unknown; old: unknown }) => {
        const msg = payload.new as ChatMessage;
        setMessages((prev) => prev.map((m) => (m.id === msg.id ? msg : m)));
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "message_reactions" }, (payload: { new: unknown; old: unknown }) => {
        const r = payload.new as ChatReaction;
        setReactions((prev) =>
          prev.some((x) => x.message_id === r.message_id && x.user_id === r.user_id && x.sticker_id === r.sticker_id) ? prev : [...prev, r],
        );
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "message_reactions" }, (payload: { new: unknown; old: unknown }) => {
        const r = payload.old as Partial<ChatReaction>;
        if (!r.message_id) return;
        setReactions((prev) => prev.filter((x) => !(x.message_id === r.message_id && x.user_id === r.user_id && x.sticker_id === r.sticker_id)));
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "emoji_reactions" }, (payload: { new: unknown; old: unknown }) => {
        const r = payload.new as ChatEmojiReaction;
        // Abonements nav filtrēts pa kanālu: citu kanālu, tēmu un atbilžu notikumus izmet, lai saraksts neaug.
        if (!r.message_id || !messageIdsRef.current.has(r.message_id)) return;
        // Sava reakcija jau ir sarakstā ar pagaidu ID: nomaina ID, nedublē.
        setEmojiReactions((prev) => (prev.some((x) => sameEmoji(x, r)) ? prev.map((x) => (sameEmoji(x, r) ? { ...x, id: r.id } : x)) : [...prev, r]));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "emoji_reactions" }, (payload: { new: unknown; old: unknown }) => {
        // Ar RLS dzēšanas notikumā ir tikai primārā atslēga.
        const id = (payload.old as Partial<ChatEmojiReaction>).id;
        if (id) setEmojiReactions((prev) => prev.filter((x) => x.id !== id));
      })
      .subscribe((status: string) => {
        if (status === "SUBSCRIBED") void catchUp();
      });
    return () => {
      sb.removeChannel(channel);
    };
  }, [sb, channelId, scrollToEnd]);

  const onReact = (messageId: string, stickerId: string) => {
    if (!me) return;
    const mine = { message_id: messageId, user_id: me.id, sticker_id: stickerId };
    const same = (x: ChatReaction) => x.message_id === messageId && x.user_id === me.id && x.sticker_id === stickerId;
    const had = reactions.some(same);
    setReactions((prev) => (had ? prev.filter((x) => !same(x)) : [...prev, mine]));
    void toggleReaction({ messageId, stickerId }).then((res) => {
      if (!res.ok) setReactions((prev) => (had ? [...prev, mine] : prev.filter((x) => !same(x))));
    });
  };

  const onEmojiReact = (messageId: string, emoji: string) => {
    if (!me) return;
    const key = { message_id: messageId, user_id: me.id, emoji };
    const had = emojiReactions.find((x) => sameEmoji(x, key));
    const temp = { ...key, id: `${PENDING_ID_PREFIX}${messageId}-${emoji}` };
    setEmojiReactions((prev) => (had ? prev.filter((x) => !sameEmoji(x, key)) : [...prev, temp]));
    setReactError(null);
    if (!had) rememberEmoji(emoji);
    void toggleEmojiReaction({ kind: "message", targetId: messageId, emoji }).then((res) => {
      if (!res.ok) {
        setEmojiReactions((prev) => (had ? [...prev, had] : prev.filter((x) => !sameEmoji(x, key))));
        setReactError(res.error ?? "Reakcija neaizgāja. Pamēģini vēlreiz.");
        return;
      }
      const realId = res.data?.id;
      if (realId) setEmojiReactions((prev) => prev.map((x) => (sameEmoji(x, key) ? { ...x, id: realId } : x)));
    });
  };

  const onSent = ({ id, body, stickerId, gif, attachment }: SentMessage) => {
    if (!me) return;
    if (gif) setGifs((prev) => (prev[gif.id] ? prev : { ...prev, [gif.id]: gif }));
    if (attachment) setAttachments((prev) => ({ ...prev, [attachment.id]: attachment }));
    const sent: ChatMessage = {
      id,
      channel_id: channelId,
      author_id: me.id,
      body: body || null,
      sticker_id: stickerId ?? null,
      gif_id: gif?.id ?? null,
      attachment_id: attachment?.id ?? null,
      reply_to: replyTo?.id ?? null,
      forwarded_from: null,
      created_at: new Date().toISOString(),
      edited_at: null,
      deleted_at: null,
    };
    setMessages((prev) => (prev.some((m) => m.id === id) ? prev : [...prev, sent]));
    setAuthors((prev) => (prev[me.id] ? prev : { ...prev, [me.id]: { username: me.username, avatar_url: me.avatarUrl, is_plus: me.isPlus } }));
    setReplyTo(null);
    scrollToEnd();
  };

  const byId = useMemo(() => new Map(messages.map((m) => [m.id, m])), [messages]);
  const find = (id: string) => byId.get(id) ?? extras[id];

  const partsOf = (m: ChatMessage): ContentParts => ({
    sticker: m.sticker_id ? stickerById.get(m.sticker_id) : undefined,
    gif: m.gif_id ? gifs[m.gif_id] : undefined,
    gifId: m.gif_id,
    attachment: m.attachment_id ? attachments[m.attachment_id] : undefined,
    attachmentId: m.attachment_id,
  });

  const forwardedOf = (m: ChatMessage): ForwardedView | null => {
    const o = m.forwarded_from ? find(m.forwarded_from) : undefined;
    return o ? { message: o, author: authors[o.author_id], content: partsOf(o) } : null;
  };

  // Teksts kopēšanai: pārsūtītai ziņai oriģināla teksts.
  const textOf = (m: ChatMessage) => (m.forwarded_from ? (find(m.forwarded_from)?.body ?? null) : m.body);

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(done);
    } catch {
      setNotice("Pārlūks neļāva kopēt. Iezīmē tekstu un spied Ctrl+C.");
    }
  };

  const jumpTo = useCallback((id: string) => {
    const el = document.getElementById(`zina-${id}`);
    if (!el) return false;
    el.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    setHighlightId(id);
    setTimeout(() => setHighlightId((cur) => (cur === id ? null : cur)), HIGHLIGHT_MS);
    return true;
  }, []);

  // Saite "Kopēt saiti" atver čatu ar ?z=<ziņas ID>.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("z");
    if (id) requestAnimationFrame(() => jumpTo(id));
  }, [jumpTo]);

  const actionsFor = (m: ChatMessage): RowActions => ({
    onReply: () => setReplyTo(m),
    onReact: (sid) => onReact(m.id, sid),
    onEmojiReact: (e) => onEmojiReact(m.id, e),
    onCopyText: () => {
      const text = textOf(m);
      if (text) void copy(text, "Teksts nokopēts.");
      else setNotice("Šajā ziņā nav teksta.");
    },
    onCopyLink: () => void copy(messageLink(window.location.origin, clubSlug, m.id), "Saite nokopēta."),
    onForward: () => setForwardIds([m.id]),
    onToggleSaved: () => {
      const had = saved.has(m.id);
      setSaved((prev) => new Set(had ? [...prev].filter((x) => x !== m.id) : [...prev, m.id]));
      void toggleSaved({ kind: "message", id: m.id }).then((res) => {
        if (res.ok) return setNotice(res.data?.saved ? "Saglabāts sadaļā \"Saglabātās\"." : "Noņemts no saglabātajām.");
        setSaved((prev) => new Set(had ? [...prev, m.id] : [...prev].filter((x) => x !== m.id)));
        setNotice(res.error ?? "Neizdevās saglabāt.");
      });
    },
    onTogglePin: () => {
      const pin = !pins.includes(m.id);
      void setPinned({ messageId: m.id, channelId, pin }).then((res) => {
        if (!res.ok) return setNotice(res.error ?? (pin ? "Neizdevās piespraust." : "Neizdevās atspraust."));
        setPins((prev) => (pin ? [m.id, ...prev] : prev.filter((x) => x !== m.id)));
        setNotice(pin ? "Piesprausts visiem." : "Atsprausts.");
      });
    },
    onStartSelect: () => setSelection([m.id]),
    onToggleSelect: () => setSelection((prev) => toggleSelection(prev ?? [], m.id)),
    onDelete: () => void deleteMessage(m.id),
    onEditStart: () => setEditingId(m.id),
    onEditCancel: () => setEditingId(null),
    onEditSave: async (body) => {
      const res = await editMessage({ messageId: m.id, body });
      if (!res.ok) return res.error ?? "Neizdevās saglabāt.";
      setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, body: body.trim(), edited_at: new Date().toISOString() } : x)));
      setEditingId(null);
      return null;
    },
  });

  const copySelection = () => {
    const chosen = messages.filter((m) => selection?.includes(m.id));
    const text = copyText(chosen.map((m) => ({ author: authors[m.author_id]?.username ?? "kāds", createdAt: m.created_at, text: textOf(m) })));
    void copy(text, `${plural(chosen.length, "Nokopēta", "Nokopētas")} ${chosen.length} ${plural(chosen.length, "ziņa", "ziņas")}.`);
    setSelection(null);
  };

  const pinnedViews = pins.flatMap((id) => {
    const m = find(id);
    return m && !m.deleted_at ? [{ message: m, author: authors[m.author_id], content: partsOf(m), inList: byId.has(id) }] : [];
  });

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {pinnedViews.length > 0 && (
          <button
            type="button"
            onClick={() => setPinsOpen(true)}
            className="flex min-h-11 items-center gap-2 border-b border-line/50 px-4 text-left text-sm hover:bg-surface"
          >
            <PushPin size={16} weight="fill" className="shrink-0 text-accent-ink" aria-hidden />
            <span className="font-semibold">Piespraustās: {pinnedViews.length}</span>
            <span className="min-w-0 flex-1 truncate text-muted">{textOf(pinnedViews[0].message) ?? ""}</span>
          </button>
        )}
        {/* flex-col-reverse: saraksts atveras apakšā jau no servera HTML, bez JS ritināšanas (punkts 34).
            Agrāk telefonā pirms JS redzēja vecākās ziņas, un jaunākais attēls parādījās tikai pēc hidratācijas.
            Šādā konteinerā scrollTop apakšā ir 0, augšup negatīvs. */}
        <div ref={listRef} className="flex flex-1 flex-col-reverse overflow-y-auto px-2 py-4 thin-scroll md:px-4">
          <div className={messages.length === 0 ? "flex flex-1 flex-col" : undefined}>
          {messages.length === 0 ? (
            <div className="grid flex-1 place-items-center p-6 text-center">
              <div>
                <p className="font-display text-xl font-bold">Te vēl klusums.</p>
                <p className="mt-1 text-muted">{canWrite ? "Uzraksti pirmais." : "Ienāc grupā, lai rakstītu."}</p>
              </div>
            </div>
          ) : (
            <ol className="space-y-0.5" aria-live="polite">
              {messages.map((m, i) => {
                const prev = messages[i - 1];
                const newDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
                const grouped =
                  !newDay &&
                  prev?.author_id === m.author_id &&
                  !m.reply_to &&
                  new Date(m.created_at).getTime() - new Date(prev.created_at).getTime() < GROUP_GAP_MS;
                const replied = m.reply_to ? byId.get(m.reply_to) : undefined;
                return (
                  <li key={m.id}>
                    {newDay && (
                      <p className="my-4 flex items-center gap-3 text-xs font-semibold text-muted">
                        <span className="h-px flex-1 bg-line" />
                        {dayFmt.format(new Date(m.created_at))}
                        <span className="h-px flex-1 bg-line" />
                      </p>
                    )}
                    <MessageRow
                      message={m}
                      author={authors[m.author_id]}
                      content={i >= messages.length - EAGER_TAIL ? { ...partsOf(m), eager: true } : partsOf(m)}
                      forwarded={m.forwarded_from ? forwardedOf(m) : undefined}
                      replied={replied}
                      repliedAuthor={replied ? authors[replied.author_id] : undefined}
                      reactions={reactions.filter((r) => r.message_id === m.id)}
                      emojiReactions={emojiReactions.filter((r) => r.message_id === m.id)}
                      quick={quick}
                      stickerById={stickerById}
                      myStickers={myStickers}
                      me={me}
                      canWrite={canWrite}
                      state={{
                        grouped,
                        saved: saved.has(m.id),
                        pinned: pins.includes(m.id),
                        editing: editingId === m.id,
                        selecting: selection !== null,
                        selected: selection?.includes(m.id) ?? false,
                        highlighted: highlightId === m.id,
                      }}
                      actions={actionsFor(m)}
                    />
                  </li>
                );
              })}
            </ol>
          )}
          </div>
        </div>
        {(reactError || notice) && (
          <p className={notice ? "px-4 pb-1 text-sm font-medium" : "px-4 pb-1 text-sm text-[var(--kirsis-ink)]"} role={notice ? "status" : "alert"}>
            {notice ?? reactError}
          </p>
        )}
        {selection !== null ? (
          <SelectionBar count={selection.length} onCopy={copySelection} onForward={() => setForwardIds(selection)} onCancel={() => setSelection(null)} />
        ) : canWrite && me ? (
          <Composer
            channelId={channelId}
            clubId={clubId}
            channelName={channelName}
            replyTo={replyTo}
            replyAuthor={replyTo ? authors[replyTo.author_id]?.username : undefined}
            onCancelReply={() => setReplyTo(null)}
            myStickers={myStickers}
            onSent={onSent}
            onSearch={(q) => setSearchQuery(q)}
          />
        ) : (
          <p className="border-t border-line/50 p-4 text-center text-sm text-muted">Rakstīt var tikai grupas biedri.</p>
        )}
      </div>
      {searchQuery !== null && <SearchPanel key={searchQuery} initialQuery={searchQuery} onClose={() => setSearchQuery(null)} />}
      <ForwardSheet
        open={forwardIds !== null}
        onClose={() => setForwardIds(null)}
        source={{ clubId, isPrivate: clubPrivate }}
        count={forwardIds?.length ?? 0}
        onForward={async (t) => {
          // Atzīmētās pārsūta tādā secībā, kādā tās ir čatā.
          const ids = messages.filter((m) => forwardIds?.includes(m.id)).map((m) => m.id);
          const res = await forwardMessages({ messageIds: ids.length ? ids : (forwardIds ?? []), channelId: t.channelId });
          if (!res.ok) return res;
          setSelection(null);
          // Uz šo pašu kanālu: ziņas uzreiz sarakstā, Realtime tās vēlāk nedublē.
          const added = t.channelId === channelId ? (res.data?.messages ?? []) : [];
          if (added.length) {
            setMessages((prev) => [...prev, ...added.filter((a) => !prev.some((m) => m.id === a.id))]);
            scrollToEnd();
          }
          return res;
        }}
      />
      <PinnedSheet
        open={pinsOpen}
        onClose={() => setPinsOpen(false)}
        pins={pinnedViews}
        canUnpin={Boolean(me?.isAdmin)}
        onJump={(id) => {
          setPinsOpen(false);
          jumpTo(id);
        }}
        onUnpin={(id) =>
          void setPinned({ messageId: id, channelId, pin: false }).then((res) => {
            if (res.ok) setPins((prev) => prev.filter((x) => x !== id));
            else setNotice(res.error ?? "Neizdevās atspraust.");
          })
        }
      />
    </div>
  );
}

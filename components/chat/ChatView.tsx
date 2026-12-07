"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import { motion } from "motion/react";
import { ArrowBendUpLeft, MagnifyingGlass, PaperPlaneRight, Smiley, SmileyWink, Sticker as StickerIcon, Trash, X } from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/Avatar";
import { Sheet } from "@/components/ui/Sheet";
import { ReportButton } from "@/components/ReportButton";
import { SearchPanel } from "@/components/chat/SearchPanel";
import { EmojiSheet } from "@/components/emoji/EmojiPicker";
import { EmojiChip, countEmoji } from "@/components/emoji/EmojiReactions";
import { useEmojiComplete } from "@/components/emoji/useEmojiComplete";
import { toggleEmojiReaction } from "@/lib/actions/reactions";
import { DEFAULT_QUICK, insertAt } from "@/lib/emoji";
import { rememberEmoji, useRecentEmoji } from "@/lib/emoji/recent";
import { getBrowserClient } from "@/lib/supabase/client";
import { deleteMessage, sendMessage, toggleReaction } from "@/lib/actions/chat";
import type { ChatAuthor, ChatEmojiReaction, ChatMessage, ChatReaction } from "@/lib/data/chat";
import type { Sticker } from "@/lib/types";
import { cx } from "@/lib/cx";

interface ChatViewProps {
  channelId: string;
  channelName: string;
  initialMessages: ChatMessage[];
  initialAuthors: Record<string, ChatAuthor>;
  initialReactions: ChatReaction[];
  initialEmojiReactions: ChatEmojiReaction[];
  stickers: Sticker[];
  myStickerIds: string[];
  me: { id: string; username: string; isAdmin: boolean; isPlus: boolean; avatarUrl: string | null } | null;
  canWrite: boolean;
}

const GROUP_GAP_MS = 5 * 60 * 1000;
const NEAR_BOTTOM_PX = 200;
const timeFmt = new Intl.DateTimeFormat("lv-LV", { hour: "2-digit", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("lv-LV", { day: "numeric", month: "long" });
const QUICK_COUNT = 3;
// Ziņa tikai no 1 līdz 6 emoji tiek rādīta lielāka, kā Discord.
const ONLY_EMOJI = new RegExp("^(?:\\p{Extended_Pictographic}|\\p{Emoji_Component}|\\u200d|\\ufe0f|\\s)+$", "u");
const MAX_JUMBO = 6;

function isJumbo(body: string): boolean {
  const text = body.trim();
  if (!ONLY_EMOJI.test(text) || /^[0-9#*\s]+$/.test(text)) return false;
  const count = [...new Intl.Segmenter("lv", { granularity: "grapheme" }).segment(text)].filter((g) => g.segment.trim()).length;
  return count <= MAX_JUMBO;
}

const sameEmoji = (a: Pick<ChatEmojiReaction, "message_id" | "user_id" | "emoji">, b: Pick<ChatEmojiReaction, "message_id" | "user_id" | "emoji">) =>
  a.message_id === b.message_id && a.user_id === b.user_id && a.emoji === b.emoji;

export function ChatView(props: ChatViewProps) {
  const { channelId, channelName, stickers, myStickerIds, me, canWrite } = props;
  const [messages, setMessages] = useState(props.initialMessages);
  const [authors, setAuthors] = useState(props.initialAuthors);
  const [reactions, setReactions] = useState(props.initialReactions);
  const [emojiReactions, setEmojiReactions] = useState(props.initialEmojiReactions);
  const [reactError, setReactError] = useState<string | null>(null);
  const recent = useRecentEmoji();
  const quick = useMemo(() => [...new Set([...recent, ...DEFAULT_QUICK])].slice(0, QUICK_COUNT), [recent]);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [searchQuery, setSearchQuery] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const authorsRef = useRef(authors);
  const messageIdsRef = useRef(new Set<string>());
  useEffect(() => {
    messageIdsRef.current = new Set(messages.map((m) => m.id));
  }, [messages]);
  useEffect(() => {
    authorsRef.current = authors;
  }, [authors]);
  const stickerById = useMemo(() => new Map(stickers.map((s) => [s.id, s])), [stickers]);
  const myStickers = useMemo(() => stickers.filter((s) => myStickerIds.includes(s.id)), [stickers, myStickerIds]);

  const scrollToEnd = useCallback(() => {
    requestAnimationFrame(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight }));
  }, []);

  useEffect(scrollToEnd, [scrollToEnd]);

  // Realtime: jaunas ziņas, labojumi, reakcijas.
  useEffect(() => {
    const sb = getBrowserClient();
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
    const channel = sb
      .channel(`chat:${channelId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `channel_id=eq.${channelId}` }, (payload: { new: unknown; old: unknown }) => {
        const msg = payload.new as ChatMessage;
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        void ensureAuthor(msg.author_id);
        const list = listRef.current;
        if (list && list.scrollHeight - list.scrollTop - list.clientHeight < NEAR_BOTTOM_PX) scrollToEnd();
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
      .subscribe();
    return () => {
      sb.removeChannel(channel);
    };
  }, [channelId, scrollToEnd]);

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
    const temp = { ...key, id: `tmp-${messageId}-${emoji}` };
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

  const onSent = (id: string, body: string, stickerId?: string) => {
    if (!me) return;
    const sent: ChatMessage = {
      id,
      channel_id: channelId,
      author_id: me.id,
      body: body || null,
      sticker_id: stickerId ?? null,
      reply_to: replyTo?.id ?? null,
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

  return (
    <div className="flex min-h-0 flex-1">
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div ref={listRef} className="flex-1 overflow-y-auto px-2 py-4 thin-scroll md:px-4">
          {messages.length === 0 ? (
            <div className="grid h-full place-items-center p-6 text-center">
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
                      grouped={grouped}
                      replied={replied}
                      repliedAuthor={replied ? authors[replied.author_id] : undefined}
                      sticker={m.sticker_id ? stickerById.get(m.sticker_id) : undefined}
                      reactions={reactions.filter((r) => r.message_id === m.id)}
                      emojiReactions={emojiReactions.filter((r) => r.message_id === m.id)}
                      quick={quick}
                      onEmojiReact={(e) => onEmojiReact(m.id, e)}
                      stickerById={stickerById}
                      myStickers={myStickers}
                      me={me}
                      canWrite={canWrite}
                      onReply={() => setReplyTo(m)}
                      onReact={(sid) => onReact(m.id, sid)}
                    />
                  </li>
                );
              })}
            </ol>
          )}
        </div>
        {reactError && (
          <p className="px-4 pb-1 text-sm text-[var(--kirsis-ink)]" role="alert">
            {reactError}
          </p>
        )}
        {canWrite && me ? (
          <Composer
            channelId={channelId}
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
    </div>
  );
}

interface MessageRowProps {
  message: ChatMessage;
  author?: ChatAuthor;
  grouped: boolean;
  replied?: ChatMessage;
  repliedAuthor?: ChatAuthor;
  sticker?: Sticker;
  reactions: ChatReaction[];
  emojiReactions: ChatEmojiReaction[];
  quick: string[];
  onEmojiReact: (emoji: string) => void;
  stickerById: Map<string, Sticker>;
  myStickers: Sticker[];
  me: ChatViewProps["me"];
  canWrite: boolean;
  onReply: () => void;
  onReact: (stickerId: string) => void;
}

function countReactions(reactions: ChatReaction[], meId?: string) {
  const counts = new Map<string, { n: number; mine: boolean }>();
  for (const r of reactions) {
    const c = counts.get(r.sticker_id) ?? { n: 0, mine: false };
    counts.set(r.sticker_id, { n: c.n + 1, mine: c.mine || r.user_id === meId });
  }
  return counts;
}

function MessageRow(props: MessageRowProps) {
  const { message: m, author, grouped, replied, repliedAuthor, sticker, stickerById, myStickers, me, canWrite, onReply, onReact, onEmojiReact, quick } = props;
  const [picker, setPicker] = useState(false);
  const [emojiPicker, setEmojiPicker] = useState(false);
  // Telefonā peles nav: pieskāriens ziņai atver un aizver darbību joslu.
  const [touchOpen, setTouchOpen] = useState(false);
  const emojiCounts = countEmoji(props.emojiReactions, me?.id);
  const name = author?.username ?? "kāds";
  const deleted = Boolean(m.deleted_at);
  const counts = countReactions(props.reactions, me?.id);
  const iconBtn = "grid size-9 place-items-center rounded-[8px] text-muted hover:bg-line hover:text-text";

  return (
    <div
      className={cx("group relative flex gap-3 rounded-[8px] px-2 hover:bg-surface/70", grouped ? "py-0.5" : "mt-3 pt-1 pb-0.5", touchOpen && "bg-surface/70")}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("button, a") || !window.matchMedia("(hover: none)").matches) return;
        setTouchOpen((v) => !v);
      }}
    >
      <div className="w-10 shrink-0">{!grouped && <Avatar name={name} src={author?.avatar_url} size={40} />}</div>
      <div className="min-w-0 flex-1">
        {replied && (
          <p className="mb-0.5 flex items-center gap-1 truncate text-xs text-muted">
            <ArrowBendUpLeft size={12} aria-hidden />
            <span className="font-semibold">{repliedAuthor?.username ?? "kāds"}</span>
            <span className="truncate">{replied.deleted_at ? "ziņa izdzēsta" : (replied.body ?? "uzlīme")}</span>
          </p>
        )}
        {!grouped && (
          <p className="flex items-baseline gap-2">
            <span className={cx("font-semibold", author?.is_plus && "text-accent-ink")}>{name}</span>
            <time className="text-xs text-muted" dateTime={m.created_at}>
              {timeFmt.format(new Date(m.created_at))}
            </time>
          </p>
        )}
        {deleted ? (
          <p className="text-sm text-muted italic">Ziņa izdzēsta.</p>
        ) : (
          <>
            {m.body && <p className={cx("break-words whitespace-pre-wrap", isJumbo(m.body) && "text-4xl leading-tight")}>{m.body}</p>}
            {sticker && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={sticker.image_path} alt={sticker.name} width={96} height={96} className="sticker-shadow mt-1 size-24" />
            )}
          </>
        )}
        {(counts.size > 0 || emojiCounts.length > 0) && (
          <div className="mt-1 flex flex-wrap gap-1" role="group" aria-label="Reakcijas">
            {[...counts.entries()].map(([sid, c]) => {
              const s = stickerById.get(sid);
              if (!s) return null;
              return (
                <motion.button
                  key={sid}
                  onClick={() => myStickers.some((x) => x.id === sid) && onReact(sid)}
                  whileTap={{ scale: 0.85 }}
                  className={cx(
                    "inline-flex min-h-9 min-w-9 items-center justify-center gap-1 rounded-[8px] px-1.5 text-xs font-semibold md:min-h-8",
                    c.mine ? "bg-raised text-text ring-2 ring-accent" : "bg-raised text-muted",
                  )}
                  aria-label={`${s.name}: ${c.n}`}
                  aria-pressed={c.mine}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={s.image_path} alt="" width={20} height={20} className="size-5" />
                  <motion.span key={c.n} initial={{ y: -6 }} animate={{ y: 0 }}>
                    {c.n}
                  </motion.span>
                </motion.button>
              );
            })}
            {emojiCounts.map((c) => (
              <EmojiChip key={c.emoji} {...c} onToggle={canWrite ? () => onEmojiReact(c.emoji) : undefined} />
            ))}
          </div>
        )}
      </div>
      {!deleted && me && (
        <div className={cx(
            "absolute -top-3 right-2 z-10 hidden items-center gap-0.5 rounded-[12px] bg-raised p-0.5 shadow-[var(--shadow-float)]",
            // Ar peli: uzbraucot. Ar tastatūru: kad fokuss ir uz kādas pogas rindā. Telefonā: pēc pieskāriena.
            "group-has-[:focus-visible]:flex [@media(hover:hover)]:group-hover:flex",
            touchOpen && "flex",
          )}
        >
          {canWrite && (
            <>
              {quick.map((e) => (
                <button key={e} onClick={() => onEmojiReact(e)} className={cx(iconBtn, "text-lg leading-none")} aria-label={`Reaģēt ar ${e}`}>
                  {e}
                </button>
              ))}
              <button onClick={() => setEmojiPicker(true)} className={iconBtn} aria-label="Reakcija ar emoji">
                <SmileyWink size={18} weight="fill" />
              </button>
              <button onClick={() => setPicker(true)} className={iconBtn} aria-label="Reakcija ar uzlīmi">
                <StickerIcon size={18} weight="fill" />
              </button>
              <button onClick={onReply} className={iconBtn} aria-label="Atbildēt">
                <ArrowBendUpLeft size={18} weight="bold" />
              </button>
            </>
          )}
          {(m.author_id === me.id || me.isAdmin) && (
            <button onClick={() => void deleteMessage(m.id)} className={iconBtn} aria-label="Dzēst ziņu">
              <Trash size={18} weight="fill" />
            </button>
          )}
          {m.author_id !== me.id && <ReportButton targetType="message" targetId={m.id} compact />}
        </div>
      )}
      <Sheet open={picker} onClose={() => setPicker(false)} title="Reakcija ar uzlīmi">
        <StickerGrid
          stickers={myStickers}
          onPick={(sid) => {
            onReact(sid);
            setPicker(false);
          }}
        />
      </Sheet>
      <EmojiSheet open={emojiPicker} onClose={() => setEmojiPicker(false)} onPick={onEmojiReact} title="Reakcija ar emoji" />
    </div>
  );
}

function StickerGrid({ stickers, onPick }: { stickers: Sticker[]; onPick: (id: string) => void }) {
  if (stickers.length === 0) {
    return <p className="pb-4 text-sm text-muted">Tev vēl nav uzlīmju. Izpildi šodienas uzdevumu vai uztaisi projektu.</p>;
  }
  return (
    <div className="grid grid-cols-4 gap-2 pb-4">
      {stickers.map((s) => (
        <button key={s.id} onClick={() => onPick(s.id)} className="grid aspect-square place-items-center rounded-[12px] bg-raised p-2 hover:bg-line" aria-label={s.name}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.image_path} alt="" width={64} height={64} className="sticker-shadow size-full" />
        </button>
      ))}
    </div>
  );
}

interface ComposerProps {
  channelId: string;
  channelName: string;
  replyTo: ChatMessage | null;
  replyAuthor?: string;
  onCancelReply: () => void;
  myStickers: Sticker[];
  onSent: (id: string, body: string, stickerId?: string) => void;
  onSearch: (query: string) => void;
}

const SO_COMMAND = /^\/(so|meklēt|meklet)\s+(.+)/i;

function Composer({ channelId, channelName, replyTo, replyAuthor, onCancelReply, myStickers, onSent, onSearch }: ComposerProps) {
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
  const [emojiPicker, setEmojiPicker] = useState(false);
  const [pending, start] = useTransition();
  const isCommand = SO_COMMAND.test(body.trim());
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const emoji = useEmojiComplete(fieldRef, body, setBody, "left-2 right-2 md:left-4 md:right-auto md:w-96");

  // Izvēlnes emoji nāk kursora vietā.
  const insertEmoji = (e: string) => {
    const el = fieldRef.current;
    const next = insertAt(body, el?.selectionStart ?? body.length, el?.selectionEnd ?? body.length, e);
    setBody(next.text);
    requestAnimationFrame(() => {
      fieldRef.current?.focus();
      fieldRef.current?.setSelectionRange(next.caret, next.caret);
    });
  };

  const send = (stickerId?: string) => {
    const text = body.trim();
    const cmd = text.match(SO_COMMAND);
    if (cmd && !stickerId) {
      onSearch(cmd[2]);
      setBody("");
      return;
    }
    if (!text && !stickerId) return;
    // Lauks iztīrās uzreiz, lai var rakstīt nākamo ziņu, kamēr šī aiziet. Kļūdas gadījumā teksts atgriežas.
    if (!stickerId) setBody("");
    start(async () => {
      const finalText = stickerId ? "" : await emoji.finalize(text);
      const res = await sendMessage({ channelId, body: stickerId ? undefined : finalText, stickerId, replyTo: replyTo?.id });
      if (!res.ok || !res.data) {
        if (!stickerId) setBody((current) => current || text);
        return setError(res.error ?? "Neizdevās.");
      }
      setError(null);
      onSent(res.data.id, finalText, stickerId);
    });
  };

  return (
    <div className="relative px-2 pb-3 md:px-4">
      {emoji.popup}
      {replyTo && (
        <div className="flex items-center justify-between rounded-t-[12px] bg-raised/60 px-3 py-1.5 text-xs text-muted">
          <span>
            Atbilde <span className="font-semibold text-text">{replyAuthor ?? "kādam"}</span>
          </span>
          <button onClick={onCancelReply} className="grid size-7 place-items-center rounded-[8px] hover:bg-line" aria-label="Atcelt atbildi">
            <X size={14} weight="bold" />
          </button>
        </div>
      )}
      {error && (
        <p className="px-1 pb-1 text-sm text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
      <form
        className={cx("flex items-end gap-1 bg-raised p-1.5 focus-within:ring-2 focus-within:ring-accent", replyTo ? "rounded-b-[12px]" : "rounded-[12px]")}
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        <button
          type="button"
          onClick={() => setPicker(true)}
          className="grid size-10 shrink-0 place-items-center rounded-[8px] text-muted hover:bg-line hover:text-text"
          aria-label="Sūtīt uzlīmi"
        >
          <StickerIcon size={22} weight="fill" />
        </button>
        <button
          type="button"
          onClick={() => setEmojiPicker(true)}
          className="grid size-10 shrink-0 place-items-center rounded-[8px] text-muted hover:bg-line hover:text-text"
          aria-label="Ielikt emoji"
        >
          <Smiley size={22} weight="fill" />
        </button>
        <label htmlFor="composer" className="sr-only">
          Ziņa kanālā {channelName}
        </label>
        <textarea
          id="composer"
          ref={fieldRef}
          value={body}
          {...emoji.fieldProps}
          onKeyDown={(e) => {
            if (emoji.onKeyDown(e)) return;
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={1}
          maxLength={2000}
          placeholder={`Raksti #${channelName}`}
          className="max-h-40 min-h-10 flex-1 resize-none bg-transparent px-2 py-2 outline-none placeholder:text-muted focus-visible:outline-none!"
        />
        <button
          type="submit"
          disabled={pending || !body.trim()}
          className="grid size-10 shrink-0 place-items-center rounded-[8px] bg-accent text-on-color disabled:bg-transparent disabled:text-muted"
          aria-label={isCommand ? "Meklēt Stack Overflow" : "Sūtīt"}
        >
          {isCommand ? <MagnifyingGlass size={20} weight="bold" /> : <PaperPlaneRight size={20} weight="fill" />}
        </button>
      </form>
      <p className="mt-1 hidden px-1 text-xs text-muted md:block">
        <kbd className="font-mono">/so</kbd> un jautājums meklē Stack Overflow. <kbd className="font-mono">:uguns</kbd> un Enter ieliek 🔥.
      </p>
      <Sheet open={picker} onClose={() => setPicker(false)} title="Sūtīt uzlīmi">
        <StickerGrid
          stickers={myStickers}
          onPick={(sid) => {
            setPicker(false);
            send(sid);
          }}
        />
      </Sheet>
      <EmojiSheet open={emojiPicker} onClose={() => setEmojiPicker(false)} onPick={insertEmoji} />
    </div>
  );
}

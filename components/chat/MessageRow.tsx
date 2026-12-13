"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  ArrowBendUpLeft,
  ArrowBendUpRight,
  BookmarkSimple,
  CheckSquare,
  Copy,
  Flag,
  LinkSimple,
  PencilSimple,
  PushPin,
  SmileyWink,
  Sticker as StickerIcon,
  Trash,
} from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/Avatar";
import { UserLink } from "@/components/profile/UserLink";
import { Sheet } from "@/components/ui/Sheet";
import { ReportSheet } from "@/components/ReportButton";
import { StickerGrid } from "@/components/chat/StickerGrid";
import { MessageContent, type ContentParts } from "@/components/chat/MessageContent";
import { EditBox } from "@/components/chat/EditBox";
import { MessageMenu, type MenuItem } from "@/components/messages/MessageMenu";
import { EmojiSheet } from "@/components/emoji/EmojiPicker";
import { EmojiChip, countEmoji } from "@/components/emoji/EmojiReactions";
import type { ChatAuthor, ChatEmojiReaction, ChatMessage, ChatReaction } from "@/lib/data/chat";
import type { Sticker } from "@/lib/types";
import { cx } from "@/lib/cx";

const timeFmt = new Intl.DateTimeFormat("lv-LV", { hour: "2-digit", minute: "2-digit" });

export interface RowMe {
  id: string;
  isAdmin: boolean;
}

// Darbības, ko ChatView dod katrai rindai. Tiesības pārbauda datubāze, šeit tikai kuras pogas rādīt.
export interface RowActions {
  onReply: () => void;
  onReact: (stickerId: string) => void;
  onEmojiReact: (emoji: string) => void;
  onCopyText: () => void;
  onCopyLink: () => void;
  onForward: () => void;
  onToggleSaved: () => void;
  onTogglePin: () => void;
  onStartSelect: () => void;
  onToggleSelect: () => void;
  onDelete: () => void;
  onEditStart: () => void;
  onEditSave: (body: string) => Promise<string | null>;
  onEditCancel: () => void;
}

export interface RowState {
  grouped: boolean;
  saved: boolean;
  pinned: boolean;
  editing: boolean;
  selecting: boolean;
  selected: boolean;
  highlighted: boolean;
}

export interface ForwardedView {
  message: ChatMessage;
  author?: ChatAuthor;
  content: ContentParts;
}

interface MessageRowProps {
  message: ChatMessage;
  author?: ChatAuthor;
  content: ContentParts;
  // Pārsūtītas ziņas oriģināls. null: oriģināls izdzēsts vai nav pieejams.
  forwarded?: ForwardedView | null;
  replied?: ChatMessage;
  repliedAuthor?: ChatAuthor;
  reactions: ChatReaction[];
  emojiReactions: ChatEmojiReaction[];
  quick: string[];
  stickerById: Map<string, Sticker>;
  myStickers: Sticker[];
  me: RowMe | null;
  canWrite: boolean;
  state: RowState;
  actions: RowActions;
}

function countReactions(reactions: ChatReaction[], meId?: string) {
  const counts = new Map<string, { n: number; mine: boolean }>();
  for (const r of reactions) {
    const c = counts.get(r.sticker_id) ?? { n: 0, mine: false };
    counts.set(r.sticker_id, { n: c.n + 1, mine: c.mine || r.user_id === meId });
  }
  return counts;
}

const iconBtn = "grid size-11 md:size-9 place-items-center rounded-[8px] text-muted hover:bg-line hover:text-text";

function menuItems(m: ChatMessage, me: RowMe, canWrite: boolean, state: RowState, a: RowActions, onReport: () => void): MenuItem[] {
  const mine = m.author_id === me.id;
  const items: (MenuItem | false)[] = [
    canWrite && { key: "reply", label: "Atbildēt", icon: <ArrowBendUpLeft size={18} />, onSelect: a.onReply },
    { key: "forward", label: "Pārsūtīt", icon: <ArrowBendUpRight size={18} />, onSelect: a.onForward },
    { key: "copy", label: "Kopēt tekstu", icon: <Copy size={18} />, onSelect: a.onCopyText },
    { key: "link", label: "Kopēt saiti", icon: <LinkSimple size={18} />, onSelect: a.onCopyLink },
    {
      key: "save",
      label: state.saved ? "Noņemt no saglabātajām" : "Saglabāt sev",
      icon: <BookmarkSimple size={18} weight={state.saved ? "fill" : "regular"} />,
      onSelect: a.onToggleSaved,
    },
    { key: "select", label: "Atzīmēt vairākas", icon: <CheckSquare size={18} />, onSelect: a.onStartSelect },
    me.isAdmin && {
      key: "pin",
      label: state.pinned ? "Atspraust" : "Piespraust visiem",
      icon: <PushPin size={18} weight={state.pinned ? "fill" : "regular"} />,
      onSelect: a.onTogglePin,
    },
    mine && !m.forwarded_from && { key: "edit", label: "Labot", icon: <PencilSimple size={18} />, onSelect: a.onEditStart },
    !mine && { key: "report", label: "Ziņot", icon: <Flag size={18} />, onSelect: onReport, danger: true },
    (mine || me.isAdmin) && { key: "delete", label: mine ? "Dzēst" : "Noņemt ziņu", icon: <Trash size={18} />, onSelect: a.onDelete, danger: true },
  ];
  return items.filter((x): x is MenuItem => Boolean(x));
}

function ReactionChips({ reactions, emoji, stickerById, myStickers, canWrite, actions }: {
  reactions: Map<string, { n: number; mine: boolean }>;
  emoji: ReturnType<typeof countEmoji>;
  stickerById: Map<string, Sticker>;
  myStickers: Sticker[];
  canWrite: boolean;
  actions: RowActions;
}) {
  if (reactions.size === 0 && emoji.length === 0) return null;
  return (
    <div className="mt-1 flex flex-wrap gap-1" role="group" aria-label="Reakcijas">
      {[...reactions.entries()].map(([sid, c]) => {
        const s = stickerById.get(sid);
        if (!s) return null;
        return (
          <motion.button
            key={sid}
            onClick={() => myStickers.some((x) => x.id === sid) && actions.onReact(sid)}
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
      {emoji.map((c) => (
        <EmojiChip key={c.emoji} {...c} onToggle={canWrite ? () => actions.onEmojiReact(c.emoji) : undefined} />
      ))}
    </div>
  );
}

export function MessageRow(props: MessageRowProps) {
  const { message: m, author, content, forwarded, replied, repliedAuthor, stickerById, myStickers, me, canWrite, state, actions, quick } = props;
  const [picker, setPicker] = useState(false);
  const [emojiPicker, setEmojiPicker] = useState(false);
  const [report, setReport] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  // Telefonā peles nav: pieskāriens ziņai atver un aizver darbību joslu.
  const [touchOpen, setTouchOpen] = useState(false);
  const name = author?.username ?? "kāds";
  const deleted = Boolean(m.deleted_at);
  const grouped = state.grouped && !state.selecting;

  return (
    <div
      id={`zina-${m.id}`}
      className={cx(
        "group relative flex gap-3 rounded-[8px] px-2 hover:bg-surface/70",
        grouped ? "py-0.5" : "mt-3 pt-1 pb-0.5",
        (touchOpen || menuOpen) && "bg-surface/70",
        state.selected && "bg-accent/15 hover:bg-accent/20",
        state.highlighted && "ring-2 ring-accent",
        state.selecting && !deleted && "cursor-pointer",
      )}
      onClick={(e) => {
        if ((e.target as HTMLElement).closest("button, a, textarea, input")) return;
        if (state.selecting) {
          if (!deleted) actions.onToggleSelect();
          return;
        }
        if (!window.matchMedia("(hover: none)").matches) return;
        setTouchOpen((v) => !v);
      }}
    >
      {state.selecting && (
        <div className="flex w-6 shrink-0 items-start pt-1">
          {!deleted && (
            <input
              type="checkbox"
              checked={state.selected}
              onChange={actions.onToggleSelect}
              aria-label={`Atzīmēt ziņu no ${name}`}
              className="size-5 accent-[var(--accent)]"
            />
          )}
        </div>
      )}
      <div className="w-10 shrink-0">
        {!grouped && author && (
          <UserLink username={author.username} label={author.username} className="block rounded-full">
            <Avatar name={name} src={author.avatar_url} userId={m.author_id} size={40} />
          </UserLink>
        )}
        {!grouped && !author && <Avatar name={name} userId={m.author_id} size={40} />}
      </div>
      <div className="min-w-0 flex-1">
        {replied && (
          <p className="mb-0.5 flex items-center gap-1 truncate text-xs text-muted">
            <ArrowBendUpLeft size={12} aria-hidden />
            <span className="font-semibold">{repliedAuthor?.username ?? "kāds"}</span>
            <span className="truncate">{replied.deleted_at ? "ziņa izdzēsta" : (replied.body ?? (replied.gif_id ? "GIF" : replied.attachment_id ? "fails" : "uzlīme"))}</span>
          </p>
        )}
        {!grouped && (
          <p className="flex items-baseline gap-2">
            {author ? (
              <UserLink username={author.username} className={cx("font-semibold hover:underline", author.is_plus && "text-accent-ink")}>
                {name}
              </UserLink>
            ) : (
              <span className="font-semibold">{name}</span>
            )}
            <time className="text-xs text-muted" dateTime={m.created_at}>
              {timeFmt.format(new Date(m.created_at))}
            </time>
            {state.pinned && (
              <span className="inline-flex items-center gap-0.5 text-xs text-muted">
                <PushPin size={12} weight="fill" aria-hidden />
                piesprausta
              </span>
            )}
          </p>
        )}
        {deleted ? (
          <p className="text-sm text-muted italic">Ziņa izdzēsta.</p>
        ) : state.editing ? (
          <EditBox initial={m.body ?? ""} onSave={actions.onEditSave} onCancel={actions.onEditCancel} />
        ) : m.forwarded_from ? (
          <ForwardedBlock forwarded={forwarded ?? null} />
        ) : (
          <MessageContent parts={content} body={m.body} edited={Boolean(m.edited_at)} />
        )}
        <ReactionChips
          reactions={countReactions(props.reactions, me?.id)}
          emoji={countEmoji(props.emojiReactions, me?.id)}
          stickerById={stickerById}
          myStickers={myStickers}
          canWrite={canWrite}
          actions={actions}
        />
      </div>
      {!deleted && me && !state.selecting && !state.editing && (
        <div
          className={cx(
            "absolute -top-3 right-2 z-10 items-center gap-0.5 rounded-[12px] bg-raised p-0.5 shadow-[var(--shadow-float)]",
            // Ar peli: uzbraucot. Ar tastatūru: kad fokuss ir uz kādas pogas rindā. Telefonā: pēc pieskāriena.
            // "hidden" un "flex" kopā nelieto: Tailwind 4 uzvar "hidden", un telefonā josla neatvērās.
            touchOpen || menuOpen ? "flex" : "hidden group-has-[:focus-visible]:flex [@media(hover:hover)]:group-hover:flex",
          )}
        >
          {canWrite && (
            <>
              {quick.map((e) => (
                <button key={e} onClick={() => actions.onEmojiReact(e)} className={cx(iconBtn, "text-lg leading-none")} aria-label={`Reaģēt ar ${e}`}>
                  {e}
                </button>
              ))}
              <button onClick={() => setEmojiPicker(true)} className={iconBtn} aria-label="Reakcija ar emoji">
                <SmileyWink size={18} weight="fill" />
              </button>
              <button onClick={() => setPicker(true)} className={iconBtn} aria-label="Reakcija ar uzlīmi">
                <StickerIcon size={18} weight="fill" />
              </button>
              <button onClick={actions.onReply} className={iconBtn} aria-label="Atbildēt">
                <ArrowBendUpLeft size={18} weight="bold" />
              </button>
            </>
          )}
          <MessageMenu items={menuItems(m, me, canWrite, state, actions, () => setReport(true))} onOpenChange={setMenuOpen} onSheetOpen={() => setTouchOpen(false)} />
        </div>
      )}
      <Sheet open={picker} onClose={() => setPicker(false)} title="Reakcija ar uzlīmi">
        <StickerGrid
          stickers={myStickers}
          onPick={(sid) => {
            actions.onReact(sid);
            setPicker(false);
          }}
        />
      </Sheet>
      <EmojiSheet open={emojiPicker} onClose={() => setEmojiPicker(false)} onPick={actions.onEmojiReact} title="Reakcija ar emoji" />
      {me && m.author_id !== me.id && <ReportSheet targetType="message" targetId={m.forwarded_from ?? m.id} open={report} onClose={() => setReport(false)} />}
    </div>
  );
}

function ForwardedBlock({ forwarded }: { forwarded: ForwardedView | null }) {
  return (
    <div className="mt-0.5 border-l-4 border-line pl-3">
      <p className="flex items-center gap-1 text-xs font-semibold text-muted">
        <ArrowBendUpRight size={12} aria-hidden />
        Pārsūtīts{forwarded?.author ? ` no ${forwarded.author.username}` : ""}
      </p>
      {forwarded && !forwarded.message.deleted_at ? (
        <MessageContent parts={forwarded.content} body={forwarded.message.body} edited={Boolean(forwarded.message.edited_at)} />
      ) : (
        <p className="text-sm text-muted italic">Oriģinālā ziņa ir izdzēsta vai nav pieejama.</p>
      )}
    </div>
  );
}

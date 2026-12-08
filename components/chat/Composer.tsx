"use client";

import { useRef, useState, useTransition } from "react";
import { Gif as GifIcon, MagnifyingGlass, PaperPlaneRight, Paperclip, Smiley, Sticker as StickerIcon, X } from "@phosphor-icons/react";
import { Sheet } from "@/components/ui/Sheet";
import { StickerGrid } from "@/components/chat/StickerGrid";
import { EmojiSheet } from "@/components/emoji/EmojiPicker";
import { GifSheet } from "@/components/gif/GifPicker";
import { useEmojiComplete } from "@/components/emoji/useEmojiComplete";
import { AttachmentDraft, DropHint } from "@/components/files/AttachmentView";
import { useFileAttach } from "@/components/files/useFileAttach";
import { ACCEPT_ATTRIBUTE } from "@/lib/files/inspect";
import type { Attachment } from "@/lib/files/attachment";
import { insertAt } from "@/lib/emoji";
import { sendMessage } from "@/lib/actions/chat";
import type { ChatMessage } from "@/lib/data/chat";
import type { Gif } from "@/lib/gif";
import type { Sticker } from "@/lib/types";
import { cx } from "@/lib/cx";

export interface SentMessage {
  id: string;
  body: string;
  stickerId?: string;
  gif?: Gif | null;
  attachment?: Attachment | null;
}

interface ComposerProps {
  channelId: string;
  clubId: string;
  channelName: string;
  replyTo: ChatMessage | null;
  replyAuthor?: string;
  onCancelReply: () => void;
  myStickers: Sticker[];
  onSent: (sent: SentMessage) => void;
  onSearch: (query: string) => void;
}

const SO_COMMAND = /^\/(so|meklēt|meklet)\s+(.+)/i;
const toolButton = "grid size-11 shrink-0 place-items-center rounded-[8px] text-muted hover:bg-line hover:text-text";

// Ziņas lauks: teksts ar emoji, uzlīme vai GIF. Uzlīme un GIF aiziet uzreiz, teksts laukā paliek.
export function Composer({ channelId, clubId, channelName, replyTo, replyAuthor, onCancelReply, myStickers, onSent, onSearch }: ComposerProps) {
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [picker, setPicker] = useState<"sticker" | "emoji" | "gif" | null>(null);
  const [pending, start] = useTransition();
  const isCommand = SO_COMMAND.test(body.trim());
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const emoji = useEmojiComplete(fieldRef, body, setBody, "left-2 right-2 md:left-4 md:right-auto md:w-96");
  const close = () => setPicker(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const files = useFileAttach({ clubId, insertText: (t) => insertText(t), inputRef: fileInput });

  // Izvēlnes emoji un ielīmēts kods nāk kursora vietā.
  const insertText = (e: string) => {
    const el = fieldRef.current;
    const next = insertAt(body, el?.selectionStart ?? body.length, el?.selectionEnd ?? body.length, e);
    setBody(next.text);
    requestAnimationFrame(() => {
      fieldRef.current?.focus();
      fieldRef.current?.setSelectionRange(next.caret, next.caret);
    });
  };

  const sendAttachment = (attachment: { stickerId: string } | { gif: Gif }) => {
    start(async () => {
      const stickerId = "stickerId" in attachment ? attachment.stickerId : undefined;
      const gifId = "gif" in attachment ? attachment.gif.id : undefined;
      const res = await sendMessage({ channelId, stickerId, gifId, replyTo: replyTo?.id });
      if (!res.ok || !res.data) return setError(res.error ?? "Neizdevās.");
      setError(null);
      onSent({ id: res.data.id, body: "", stickerId, gif: res.data.gif });
    });
  };

  const sendText = () => {
    const text = body.trim();
    const cmd = text.match(SO_COMMAND);
    if (cmd) {
      onSearch(cmd[2]);
      setBody("");
      return;
    }
    const attachment = files.attachment;
    if ((!text && !attachment) || files.uploading) return;
    // Lauks iztīrās uzreiz, lai var rakstīt nākamo ziņu, kamēr šī aiziet. Kļūdas gadījumā teksts un fails atgriežas.
    setBody("");
    files.clear();
    start(async () => {
      const finalText = text ? await emoji.finalize(text) : "";
      const res = await sendMessage({ channelId, body: finalText || undefined, attachmentId: attachment?.id, replyTo: replyTo?.id });
      if (!res.ok || !res.data) {
        setBody((current) => current || text);
        if (attachment) files.restore(attachment);
        return setError(res.error ?? "Neizdevās.");
      }
      setError(null);
      onSent({ id: res.data.id, body: finalText, attachment });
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
          <button onClick={onCancelReply} className="-my-2 grid size-11 place-items-center rounded-[8px] hover:bg-line" aria-label="Atcelt atbildi">
            <X size={14} weight="bold" />
          </button>
        </div>
      )}
      {(error || files.error) && (
        <p className="px-1 pb-1 text-sm text-[var(--kirsis-ink)]" role="alert">
          {files.error ?? error}
        </p>
      )}
      {(files.attachment || files.uploading) && (
        <div className="px-1 pt-2 pb-2">
          <AttachmentDraft attachment={files.attachment} uploading={files.uploading} onRemove={files.clear} />
        </div>
      )}
      <form
        className={cx("relative flex items-end gap-1 bg-raised p-1.5 focus-within:ring-2 focus-within:ring-accent", replyTo ? "rounded-b-[12px]" : "rounded-[12px]")}
        onSubmit={(e) => {
          e.preventDefault();
          sendText();
        }}
        {...files.dropProps}
      >
        <DropHint show={files.dragging} />
        <input
          ref={fileInput}
          type="file"
          accept={ACCEPT_ATTRIBUTE}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          data-testid="chat-file-input"
          onChange={(e) => files.onInputChange(e.target.files)}
        />
        <button type="button" onClick={files.openPicker} className={toolButton} aria-label="Pievienot failu">
          <Paperclip size={22} weight="fill" />
        </button>
        <button type="button" onClick={() => setPicker("sticker")} className={toolButton} aria-label="Sūtīt uzlīmi">
          <StickerIcon size={22} weight="fill" />
        </button>
        <button type="button" onClick={() => setPicker("gif")} className={toolButton} aria-label="Sūtīt GIF">
          <GifIcon size={24} weight="fill" />
        </button>
        <button type="button" onClick={() => setPicker("emoji")} className={toolButton} aria-label="Ielikt emoji">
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
          onPaste={files.onPaste}
          onKeyDown={(e) => {
            if (emoji.onKeyDown(e)) return;
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              sendText();
            }
          }}
          rows={1}
          maxLength={2000}
          placeholder={`Raksti #${channelName}`}
          className="max-h-40 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 outline-none placeholder:text-muted focus-visible:outline-none!"
        />
        <button
          type="submit"
          disabled={pending || Boolean(files.uploading) || (!body.trim() && !files.attachment)}
          className="grid size-11 shrink-0 place-items-center rounded-[8px] bg-accent text-on-color disabled:bg-transparent disabled:text-muted"
          aria-label={isCommand ? "Meklēt Stack Overflow" : "Sūtīt"}
        >
          {isCommand ? <MagnifyingGlass size={20} weight="bold" /> : <PaperPlaneRight size={20} weight="fill" />}
        </button>
      </form>
      <p className="mt-1 hidden px-1 text-xs text-muted md:block">
        <kbd className="font-mono">/so</kbd> un jautājums meklē Stack Overflow. <kbd className="font-mono">:uguns</kbd> un Enter ieliek 🔥. Failu līdz 10 MB vari ievilkt vai ielīmēt.
      </p>
      <Sheet open={picker === "sticker"} onClose={close} title="Sūtīt uzlīmi">
        <StickerGrid
          stickers={myStickers}
          onPick={(sid) => {
            close();
            sendAttachment({ stickerId: sid });
          }}
        />
      </Sheet>
      <EmojiSheet open={picker === "emoji"} onClose={close} onPick={insertText} />
      <GifSheet open={picker === "gif"} onClose={close} onPick={(gif) => sendAttachment({ gif })} title="Sūtīt GIF" />
    </div>
  );
}

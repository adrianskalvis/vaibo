"use client";

import { useRef, useState, useTransition } from "react";
import { BracketsCurly, Gif as GifIcon, MagnifyingGlass, PaperPlaneRight, Paperclip, Question, Smiley, Sticker as StickerIcon, X } from "@phosphor-icons/react";
import { Sheet } from "@/components/ui/Sheet";
import { StickerGrid } from "@/components/chat/StickerGrid";
import { EmojiSheet } from "@/components/emoji/EmojiPicker";
import { GifSheet } from "@/components/gif/GifPicker";
import { useEmojiComplete } from "@/components/emoji/useEmojiComplete";
import { HelpSheet } from "@/components/chat/HelpSheet";
import { useCommandMenu } from "@/components/chat/useCommandMenu";
import { AttachmentDraft, DropHint } from "@/components/files/AttachmentView";
import { useFileAttach } from "@/components/files/useFileAttach";
import { ACCEPT_ATTRIBUTE } from "@/lib/files/inspect";
import type { Attachment } from "@/lib/files/attachment";
import { insertAt } from "@/lib/emoji";
import { CODE_FENCE_CARET, CODE_FENCE_TEMPLATE, parseCommand, type ChatCommand } from "@/lib/chat/commands";
import { isInsideOpenFence } from "@/lib/code/fence";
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

const POPUP_CLASS = "left-2 right-2 md:left-4 md:right-auto md:w-96";
const toolButton = "grid size-11 shrink-0 place-items-center rounded-[8px] text-muted hover:bg-line hover:text-text";

// Ziņas lauks: teksts ar emoji, uzlīme vai GIF. Uzlīme un GIF aiziet uzreiz, teksts laukā paliek.
export function Composer({ channelId, clubId, channelName, replyTo, replyAuthor, onCancelReply, myStickers, onSent, onSearch }: ComposerProps) {
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [picker, setPicker] = useState<"sticker" | "emoji" | "gif" | "help" | null>(null);
  const [pending, start] = useTransition();
  const isSearch = parseCommand(body)?.command.id === "so";
  const fieldRef = useRef<HTMLTextAreaElement>(null);
  const emoji = useEmojiComplete(fieldRef, body, setBody, POPUP_CLASS);
  const close = () => setPicker(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const files = useFileAttach({ clubId, insertText: (t) => insertText(t), inputRef: fileInput });

  const placeCaret = (caret: number) => {
    requestAnimationFrame(() => {
      fieldRef.current?.focus();
      fieldRef.current?.setSelectionRange(caret, caret);
    });
  };

  // Tukšs ``` bloks kursora vietā. Iezīmēts teksts nonāk blokā. Kursors stāv bloka iekšā.
  const insertCodeBlock = (text = body) => {
    const el = fieldRef.current;
    const start = Math.min(el?.selectionStart ?? text.length, text.length);
    const end = Math.min(el?.selectionEnd ?? text.length, text.length);
    const selected = text.slice(start, end);
    const prefix = start > 0 && text[start - 1] !== "\n" ? "\n" : "";
    const block = selected ? `\`\`\`\n${selected}\n\`\`\`` : CODE_FENCE_TEMPLATE;
    const caret = start + prefix.length + (selected ? block.length : CODE_FENCE_CARET);
    setBody(text.slice(0, start) + prefix + block + text.slice(end));
    placeCaret(caret);
  };

  // Komanda no "/" izvēlnes vai nosūtīta kā teksts. Ziņa netiek sūtīta, lauks iztīrās.
  const runCommand = (command: ChatCommand, arg: string) => {
    if (command.id === "so" && !arg) {
      setBody("/so ");
      return placeCaret(4);
    }
    setBody("");
    if (command.id === "so") return onSearch(arg);
    if (command.id === "code") return insertCodeBlock("");
    if (command.id === "file") return files.openPicker();
    setPicker(command.id);
  };
  const commands = useCommandMenu(body, (c) => runCommand(c, ""), POPUP_CLASS);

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
    const cmd = parseCommand(text);
    if (cmd) return runCommand(cmd.command, cmd.arg);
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
      {commands.popup}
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
        <button type="button" onClick={() => insertCodeBlock()} className={cx(toolButton, "hidden md:grid")} aria-label="Ielikt koda bloku" title="Kods">
          <BracketsCurly size={22} weight="bold" />
        </button>
        <label htmlFor="composer" className="sr-only">
          Ziņa kanālā {channelName}
        </label>
        <textarea
          id="composer"
          ref={fieldRef}
          value={body}
          {...emoji.fieldProps}
          {...(commands.open ? commands.fieldProps : {})}
          onPaste={files.onPaste}
          onKeyDown={(e) => {
            if (commands.onKeyDown(e) || emoji.onKeyDown(e)) return;
            if (e.key !== "Enter" || e.shiftKey) return;
            const sendNow = e.metaKey || e.ctrlKey;
            if (!sendNow && isInsideOpenFence(body, e.currentTarget.selectionStart ?? body.length)) return;
            e.preventDefault();
            sendText();
          }}
          rows={1}
          maxLength={2000}
          placeholder="Raksti / lai redzētu komandas"
          className={cx(body ? "field-sizing-content" : "overflow-hidden whitespace-nowrap", "max-h-40 min-h-11 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 outline-none placeholder:text-muted focus-visible:outline-none!")}
        />
        <button
          type="submit"
          disabled={pending || Boolean(files.uploading) || (!body.trim() && !files.attachment)}
          className="grid size-11 shrink-0 place-items-center rounded-[8px] bg-accent text-on-color disabled:bg-transparent disabled:text-muted"
          aria-label={isSearch ? "Meklēt Stack Overflow" : "Sūtīt"}
        >
          {isSearch ? <MagnifyingGlass size={20} weight="bold" /> : <PaperPlaneRight size={20} weight="fill" />}
        </button>
      </form>
      <div className="mt-1 hidden items-center gap-2 px-1 text-xs text-muted md:flex">
        <p className="min-w-0 flex-1">
          <kbd className="font-mono">/so</kbd> un jautājums meklē Stack Overflow. <kbd className="font-mono">/help</kbd> rāda visas komandas. Failu līdz 10 MB vari ievilkt vai
          ielīmēt.
        </p>
        <button
          type="button"
          onClick={() => setPicker("help")}
          className="-my-2 grid size-11 shrink-0 place-items-center rounded-[8px] hover:bg-line hover:text-text"
          aria-label="Komandas un noformējums"
        >
          <Question size={18} weight="fill" />
        </button>
      </div>
      <Sheet open={picker === "sticker"} onClose={close} title="Sūtīt uzlīmi">
        <StickerGrid
          stickers={myStickers}
          onPick={(sid) => {
            close();
            sendAttachment({ stickerId: sid });
          }}
        />
      </Sheet>
      <HelpSheet open={picker === "help"} onClose={close} />
      <EmojiSheet open={picker === "emoji"} onClose={close} onPick={insertText} />
      <GifSheet open={picker === "gif"} onClose={close} onPick={(gif) => sendAttachment({ gif })} title="Sūtīt GIF" />
    </div>
  );
}

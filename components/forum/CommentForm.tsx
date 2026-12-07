"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Gif as GifIcon, Smiley } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { EmojiSheet } from "@/components/emoji/EmojiPicker";
import { GifAttachment } from "@/components/gif/GifAttachment";
import { GifSheet } from "@/components/gif/GifPicker";
import { useEmojiComplete } from "@/components/emoji/useEmojiComplete";
import { addComment } from "@/lib/actions/forum";
import { insertAt } from "@/lib/emoji";
import type { Gif } from "@/lib/gif";

export function CommentForm({ postId, path }: { postId: string; path: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [picker, setPicker] = useState<"emoji" | "gif" | null>(null);
  const [gif, setGif] = useState<Gif | null>(null);
  const [pending, start] = useTransition();
  const ref = useRef<HTMLTextAreaElement>(null);
  const emoji = useEmojiComplete(ref, body, setBody);

  // Izvēlnes emoji nāk kursora vietā, ne teksta beigās.
  const insertEmoji = (e: string) => {
    const el = ref.current;
    const next = insertAt(body, el?.selectionStart ?? body.length, el?.selectionEnd ?? body.length, e);
    setBody(next.text);
    requestAnimationFrame(() => {
      ref.current?.focus();
      ref.current?.setSelectionRange(next.caret, next.caret);
    });
  };

  return (
    <form
      className="relative space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await addComment({ postId, body: await emoji.finalize(body), gifId: gif?.id, path });
          if (!res.ok) return setError(res.error ?? "Atbilde neaizgāja. Pamēģini vēlreiz.");
          setBody("");
          setGif(null);
          setError(null);
          router.refresh();
        });
      }}
    >
      <label htmlFor="c-body" className="sr-only">
        Tava atbilde
      </label>
      <div className="relative">
        {emoji.popup}
        <textarea
          id="c-body"
          ref={ref}
          value={body}
          {...emoji.fieldProps}
          onKeyDown={(e) => emoji.onKeyDown(e)}
          rows={3}
          maxLength={3000}
          placeholder="Tava atbilde"
          className="w-full rounded-[12px] bg-surface min-h-24 resize-none p-3 pr-14 outline-none focus:ring-2 focus:ring-accent"
        />
        <div className="absolute top-1 right-1 flex flex-col">
          <button
            type="button"
            onClick={() => setPicker("emoji")}
            className="grid size-11 place-items-center rounded-[8px] text-muted hover:bg-raised hover:text-text"
            aria-label="Ielikt emoji"
          >
            <Smiley size={22} weight="fill" />
          </button>
          <button
            type="button"
            onClick={() => setPicker("gif")}
            className="grid size-11 place-items-center rounded-[8px] text-muted hover:bg-raised hover:text-text"
            aria-label="Pievienot GIF"
          >
            <GifIcon size={24} weight="fill" />
          </button>
        </div>
      </div>
      {gif && <GifAttachment gif={gif} onRemove={() => setGif(null)} />}
      {error && (
        <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending || (!body.trim() && !gif)}>
        {pending ? "Sūtu" : "Atbildēt"}
      </Button>
      <EmojiSheet open={picker === "emoji"} onClose={() => setPicker(null)} onPick={insertEmoji} />
      <GifSheet open={picker === "gif"} onClose={() => setPicker(null)} onPick={setGif} title="Pievienot GIF" />
    </form>
  );
}

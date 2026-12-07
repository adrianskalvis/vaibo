"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Smiley } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { EmojiSheet } from "@/components/emoji/EmojiPicker";
import { useEmojiComplete } from "@/components/emoji/useEmojiComplete";
import { addComment } from "@/lib/actions/forum";
import { insertAt } from "@/lib/emoji";

export function CommentForm({ postId, path }: { postId: string; path: string }) {
  const router = useRouter();
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [picker, setPicker] = useState(false);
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
      className="space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await addComment({ postId, body: await emoji.finalize(body), path });
          if (!res.ok) return setError(res.error ?? "Atbilde neaizgāja. Pamēģini vēlreiz.");
          setBody("");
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
          className="w-full rounded-[12px] bg-surface p-3 pr-12 outline-none focus:ring-2 focus:ring-accent"
        />
        <button
          type="button"
          onClick={() => setPicker(true)}
          className="absolute top-1.5 right-1.5 grid size-10 place-items-center rounded-[8px] text-muted hover:bg-raised hover:text-text"
          aria-label="Ielikt emoji"
        >
          <Smiley size={22} weight="fill" />
        </button>
      </div>
      {error && (
        <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
      <Button type="submit" disabled={pending || !body.trim()}>
        {pending ? "Sūtu" : "Atbildēt"}
      </Button>
      <EmojiSheet open={picker} onClose={() => setPicker(false)} onPick={insertEmoji} />
    </form>
  );
}

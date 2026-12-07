"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Gif as GifIcon, Plus } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useEmojiComplete } from "@/components/emoji/useEmojiComplete";
import { GifAttachment } from "@/components/gif/GifAttachment";
import { GifPicker } from "@/components/gif/GifPicker";
import { createTopic } from "@/lib/actions/forum";
import { FORUM_TAGS, type ForumTag } from "@/lib/forum-tags";
import type { Gif } from "@/lib/gif";
import { cx } from "@/lib/cx";

const field = "w-full rounded-[12px] bg-raised px-3 outline-none focus:ring-2 focus:ring-accent";

export function NewTopicButton({ clubId, clubSlug }: { clubId: string; clubSlug: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState<ForumTag[]>(["jautājums"]);
  const [error, setError] = useState<string | null>(null);
  const [gif, setGif] = useState<Gif | null>(null);
  // GIF izvēlne atveras tajā pašā logā, jo otrs logs virs šī aizsegtu formu.
  const [choosingGif, setChoosingGif] = useState(false);
  const [pending, start] = useTransition();
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const emoji = useEmojiComplete(bodyRef, body, setBody);

  const toggle = (t: ForumTag) =>
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : prev.length >= 3 ? prev : [...prev, t]));

  return (
    <>
      <Button onClick={() => setOpen(true)} size="sm">
        <Plus weight="bold" size={16} aria-hidden />
        Jauna tēma
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Jauna tēma">
        {choosingGif && (
          <div className="pb-3">
            <GifPicker
              onPick={(g) => {
                setGif(g);
                setChoosingGif(false);
              }}
            />
            <Button variant="secondary" className="mt-2 w-full" onClick={() => setChoosingGif(false)}>
              Atgriezties pie tēmas
            </Button>
          </div>
        )}
        <form
          hidden={choosingGif}
          className="space-y-3 pb-3"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const res = await createTopic({ clubId, clubSlug, title, body: await emoji.finalize(body), tags, gifId: gif?.id });
              if (!res.ok || !res.data) return setError(res.error ?? "Neizdevās.");
              setOpen(false);
              router.push(`/g/${clubSlug}/forums/${res.data.id}`);
            });
          }}
        >
          <label className="block text-sm font-medium" htmlFor="t-title">
            Virsraksts
          </label>
          <input id="t-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={140} className={cx(field, "min-h-11")} placeholder="Kā Python nolasīt CSV failu?" />
          <label className="block text-sm font-medium" htmlFor="t-body">
            Teksts
          </label>
          <div className="relative">
            {emoji.popup}
            <textarea
              id="t-body"
              ref={bodyRef}
              value={body}
              {...emoji.fieldProps}
              onKeyDown={(e) => emoji.onKeyDown(e)}
              rows={6}
              maxLength={5000}
              className={cx(field, "py-2")}
              placeholder="Ko jau pamēģināji? Kāda kļūda parādās?"
            />
          </div>
          {gif ? (
            <GifAttachment gif={gif} onRemove={() => setGif(null)} />
          ) : (
            <Button type="button" variant="secondary" size="sm" onClick={() => setChoosingGif(true)}>
              <GifIcon size={20} weight="fill" aria-hidden />
              Pievienot GIF
            </Button>
          )}
          <fieldset>
            <legend className="mb-1.5 text-sm font-medium">Birkas (1 līdz 3)</legend>
            <div className="flex flex-wrap gap-1.5">
              {FORUM_TAGS.map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => toggle(t)}
                  aria-pressed={tags.includes(t)}
                  className={cx("min-h-9 rounded-[8px] px-3 text-sm font-medium", tags.includes(t) ? "bg-accent text-on-color" : "bg-raised text-muted")}
                >
                  {t}
                </button>
              ))}
            </div>
          </fieldset>
          {error && (
            <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? "Saglabāju" : "Publicēt tēmu"}
          </Button>
        </form>
      </Sheet>
    </>
  );
}

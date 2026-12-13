"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Gif as GifIcon, Paperclip, Plus } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useEmojiComplete } from "@/components/emoji/useEmojiComplete";
import { GifAttachment } from "@/components/gif/GifAttachment";
import { AttachmentDraft, DropHint } from "@/components/files/AttachmentView";
import { useFileAttach } from "@/components/files/useFileAttach";
import { ACCEPT_ATTRIBUTE } from "@/lib/files/inspect";
import { insertAt } from "@/lib/emoji";
import { GifPicker } from "@/components/gif/GifPicker";
import { createTopic } from "@/lib/actions/forum";
import { FORUM_TAGS, type ForumTag } from "@/lib/forum-tags";
import type { MyGroupTag } from "@/lib/data/forum";
import type { Gif } from "@/lib/gif";
import { cx } from "@/lib/cx";

const field = "w-full rounded-[12px] bg-raised px-3 outline-none focus:ring-2 focus:ring-accent";

interface NewTopicButtonProps {
  clubId: string;
  clubSlug: string;
  // Savu grupu birkas. Filtrā izvēlētās grupas birka ir atzīmēta jau sākumā.
  groupTags: MyGroupTag[];
  preselect: string[];
}

const MAX_GROUP_TAGS = 3;

export function NewTopicButton({ clubId, clubSlug, groupTags, preselect }: NewTopicButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [tags, setTags] = useState<ForumTag[]>(["jautājums"]);
  const [groupIds, setGroupIds] = useState<string[]>(() => groupTags.filter((t) => preselect.includes(t.slug)).slice(0, MAX_GROUP_TAGS).map((t) => t.id));
  const privateChosen = groupTags.filter((t) => t.is_private && groupIds.includes(t.id));
  const [error, setError] = useState<string | null>(null);
  const [gif, setGif] = useState<Gif | null>(null);
  // GIF izvēlne atveras tajā pašā logā, jo otrs logs virs šī aizsegtu formu.
  const [choosingGif, setChoosingGif] = useState(false);
  const [pending, start] = useTransition();
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const emoji = useEmojiComplete(bodyRef, body, setBody);
  // Ielīmēts kods nāk kursora vietā kā ``` bloks.
  const insertText = (t: string) => {
    const el = bodyRef.current;
    const next = insertAt(body, el?.selectionStart ?? body.length, el?.selectionEnd ?? body.length, t);
    setBody(next.text);
    requestAnimationFrame(() => {
      bodyRef.current?.focus();
      bodyRef.current?.setSelectionRange(next.caret, next.caret);
    });
  };
  const fileInput = useRef<HTMLInputElement>(null);
  const files = useFileAttach({ clubId, insertText, inputRef: fileInput });

  const toggle = (t: ForumTag) =>
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : prev.length >= 3 ? prev : [...prev, t]));
  const toggleGroup = (id: string) =>
    setGroupIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev.length >= MAX_GROUP_TAGS ? prev : [...prev, id]));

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
              const res = await createTopic({ clubId, clubSlug, title, body: await emoji.finalize(body), tags, gifId: gif?.id, attachmentId: files.attachment?.id, groupTagIds: groupIds });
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
          <div className="relative" {...files.dropProps}>
            <DropHint show={files.dragging} />
            {emoji.popup}
            <textarea
              id="t-body"
              ref={bodyRef}
              value={body}
              {...emoji.fieldProps}
              onKeyDown={(e) => emoji.onKeyDown(e)}
              onPaste={files.onPaste}
              rows={6}
              maxLength={5000}
              className={cx(field, "py-2")}
              placeholder="Ko jau pamēģināji? Kāda kļūda parādās?"
            />
          </div>
          <div className="flex flex-wrap items-start gap-2">
            {gif ? (
              <GifAttachment gif={gif} onRemove={() => setGif(null)} />
            ) : (
              <Button type="button" variant="secondary" size="sm" onClick={() => setChoosingGif(true)}>
                <GifIcon size={20} weight="fill" aria-hidden />
                Pievienot GIF
              </Button>
            )}
            {files.attachment || files.uploading ? (
              <AttachmentDraft attachment={files.attachment} uploading={files.uploading} onRemove={files.clear} />
            ) : (
              <Button type="button" variant="secondary" size="sm" onClick={files.openPicker}>
                <Paperclip size={20} weight="fill" aria-hidden />
                Pievienot failu
              </Button>
            )}
            <input
              ref={fileInput}
              type="file"
              accept={ACCEPT_ATTRIBUTE}
              className="sr-only"
              tabIndex={-1}
              aria-hidden
              data-testid="topic-file-input"
              onChange={(e) => files.onInputChange(e.target.files)}
            />
          </div>
          {files.error && (
            <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
              {files.error}
            </p>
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
                  className={cx("min-h-11 rounded-[8px] px-3 text-sm font-medium md:min-h-9", tags.includes(t) ? "bg-accent text-on-color" : "bg-raised text-muted")}
                >
                  {t}
                </button>
              ))}
            </div>
          </fieldset>
          {groupTags.length > 0 && (
            <fieldset>
              <legend className="mb-1.5 text-sm font-medium">Grupas birka (0 līdz 3)</legend>
              <div className="flex flex-wrap gap-1.5">
                {groupTags.map((t) => {
                  const on = groupIds.includes(t.id);
                  return (
                    <button
                      type="button"
                      key={t.id}
                      data-color={t.color}
                      onClick={() => toggleGroup(t.id)}
                      aria-pressed={on}
                      title={t.club_name}
                      className={cx("min-h-11 rounded-[8px] px-3 text-sm font-semibold md:min-h-9", on ? "bg-accent text-on-color" : "bg-bg text-accent-ink")}
                    >
                      #{t.slug}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}
          <p className="rounded-[12px] bg-raised px-3 py-2 text-sm text-muted" data-testid="topic-public-note">
            {privateChosen.length > 0
              ? `${privateChosen.map((t) => t.club_name).join(", ")} ${privateChosen.length > 1 ? "ir privātas grupas" : "ir privāta grupa"}, bet tēma forumā būs publiska. To var lasīt arī bez konta.`
              : "Tēma forumā būs publiska. To var lasīt arī bez konta."}
          </p>
          {error && (
            <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={pending || Boolean(files.uploading)}>
            {pending ? "Saglabāju" : "Publicēt tēmu"}
          </Button>
        </form>
      </Sheet>
    </>
  );
}

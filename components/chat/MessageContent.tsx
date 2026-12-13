"use client";

import { GifImage } from "@/components/gif/GifImage";
import { AttachmentView } from "@/components/files/AttachmentView";
import { RichText } from "@/components/code/RichText";
import type { Attachment } from "@/lib/files/attachment";
import type { Gif } from "@/lib/gif";
import type { Sticker } from "@/lib/types";
import { cx } from "@/lib/cx";

// Ziņas saturs bez autora un darbībām: teksts, uzlīme, GIF, fails. To pašu rāda pārsūtītā ziņā.
export interface ContentParts {
  sticker?: Sticker;
  gif?: Gif;
  gifId: string | null;
  attachment?: Attachment;
  attachmentId: string | null;
  // Pēdējās ziņas ir redzamas uzreiz (čats atveras apakšā), tāpēc to attēli lādējas bez "lazy" (punkts 34).
  eager?: boolean;
}

// Ziņa tikai no 1 līdz 6 emoji tiek rādīta lielāka, kā Discord.
const ONLY_EMOJI = new RegExp("^(?:\\p{Extended_Pictographic}|\\p{Emoji_Component}|\\u200d|\\ufe0f|\\s)+$", "u");
const MAX_JUMBO = 6;

function isJumbo(body: string): boolean {
  const text = body.trim();
  if (!ONLY_EMOJI.test(text) || /^[0-9#*\s]+$/.test(text)) return false;
  const count = [...new Intl.Segmenter("lv", { granularity: "grapheme" }).segment(text)].filter((g) => g.segment.trim()).length;
  return count <= MAX_JUMBO;
}

export function MessageContent({ parts, body, edited }: { parts: ContentParts; body: string | null; edited: boolean }) {
  const { sticker, gif, gifId, attachment, attachmentId, eager } = parts;
  return (
    <>
      {body && <RichText text={body} className={cx(isJumbo(body) && "text-4xl leading-tight")} />}
      {edited && <span className="text-xs text-muted">(labots)</span>}
      {sticker && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={sticker.image_path} alt={sticker.name} width={96} height={96} className="sticker-shadow mt-1 size-24" />
      )}
      {/* GIF bez `eager`: nekustīgais kadrs nāk pēc lapas `load`, lai nedala tīklu ar pirmo attēlu (punkts 34). */}
      {gif && <GifImage gif={gif} />}
      {gifId && !gif && <p className="text-sm text-muted">GIF</p>}
      {attachment && <AttachmentView attachment={attachment} eager={eager} />}
      {attachmentId && !attachment && <p className="text-sm text-muted">Fails</p>}
    </>
  );
}

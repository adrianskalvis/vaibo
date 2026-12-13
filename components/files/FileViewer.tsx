"use client";

import dynamic from "next/dynamic";
import { ArrowSquareOut, DownloadSimple } from "@phosphor-icons/react";
import { Sheet } from "@/components/ui/Sheet";
import type { Attachment } from "@/lib/files/attachment";
import { formatBytes } from "@/lib/files/inspect";
import { downloadUrl, previewKind, type PreviewKind } from "@/lib/files/preview";
import type { useFreshUrl } from "./useFreshUrl";
import { ImagePreview } from "./viewers/ImagePreview";
import { Loading } from "./viewers/states";

// Teksta un PDF skatītāji ielādējas tikai atverot: react-markdown un pdf.js nav galvenajā pakotnē.
const TextPreview = dynamic(() => import("./viewers/TextPreview").then((m) => m.TextPreview), { loading: Loading });
const PdfPreview = dynamic(() => import("./viewers/PdfPreview").then((m) => m.PdfPreview), { loading: Loading });

// Telefonā abas pogas stāv vienā rindā un dala platumu, izmērs ir rindā virs tām.
const ACTION =
  "inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[12px] bg-raised px-2 text-[13px] font-semibold hover:bg-line sm:flex-none sm:px-3 sm:text-sm";

// Failu skatītājs virs lapas (BACKLOG punkts 27): attēls, PDF, Markdown, kods, video, audio.
// Saite ir parakstīta un derīga 15 minūtes. Novecojušu saiti pogas pārparaksta (`guardClick` no useFreshUrl).
export function FileViewer({
  attachment: a,
  guardClick,
  open,
  onClose,
}: {
  attachment: Attachment;
  guardClick: ReturnType<typeof useFreshUrl>["guardClick"];
  open: boolean;
  onClose: () => void;
}) {
  if (!a.url) return null;
  const kind = previewKind(a.mime_type, a.file_name);

  return (
    <Sheet open={open} onClose={onClose} title={a.file_name} size="xl">
      <div className="mb-3 flex flex-wrap items-center gap-2" data-testid="file-viewer">
        <span className="w-full text-sm text-muted sm:mr-auto sm:w-auto">{formatBytes(a.size_bytes)}</span>
        <a
          href={a.url}
          onClick={guardClick((next) => next, true)}
          target="_blank"
          rel="noopener noreferrer"
          referrerPolicy="no-referrer"
          className={ACTION}
        >
          <ArrowSquareOut size={18} weight="fill" aria-hidden />
          Atvērt jaunā cilnē
        </a>
        <a
          href={downloadUrl(a.url, a.file_name)}
          onClick={guardClick((next) => downloadUrl(next, a.file_name), false)}
          rel="noopener noreferrer"
          referrerPolicy="no-referrer"
          className={ACTION}
        >
          <DownloadSimple size={18} weight="fill" aria-hidden />
          Lejupielādēt
        </a>
      </div>
      {open && <Preview attachment={a} url={a.url} kind={kind} />}
    </Sheet>
  );
}

function Preview({ attachment: a, url, kind }: { attachment: Attachment; url: string; kind: PreviewKind }) {
  switch (kind) {
    case "image":
      return <ImagePreview url={url} fileName={a.file_name} width={a.width} />;
    case "pdf":
      return <PdfPreview url={url} />;
    case "markdown":
    case "code":
      return <TextPreview url={url} fileName={a.file_name} markdown={kind === "markdown"} />;
    case "video":
      return <video src={url} controls playsInline preload="metadata" className="mb-4 max-h-[68dvh] w-full rounded-[12px] bg-bg" />;
    case "audio":
      return <audio src={url} controls preload="metadata" className="mb-6 w-full" />;
    default:
      return <p className="pb-6 text-sm text-muted">Šo failu te nevar apskatīt. Lejupielādē to.</p>;
  }
}

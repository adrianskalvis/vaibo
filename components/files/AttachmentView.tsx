"use client";

import { useRef, useState } from "react";
import {
  DownloadSimple,
  FileArchive,
  FileAudio,
  FileCode,
  File as FileIcon,
  FilePdf,
  FileVideo,
  X,
} from "@phosphor-icons/react";
import { FileViewer } from "@/components/files/FileViewer";
import { useFreshUrl } from "@/components/files/useFreshUrl";
import type { Attachment } from "@/lib/files/attachment";
import { extensionOf, formatBytes, imageBox, isImageMime } from "@/lib/files/inspect";
import { downloadUrl, previewKind } from "@/lib/files/preview";
import { cx } from "@/lib/cx";

function FileGlyph({ mime, name }: { mime: string; name: string }) {
  if (mime === "application/pdf") return <FilePdf size={28} weight="fill" aria-hidden />;
  if (mime === "application/zip") return <FileArchive size={28} weight="fill" aria-hidden />;
  if (mime.startsWith("video/")) return <FileVideo size={28} weight="fill" aria-hidden />;
  if (mime.startsWith("audio/")) return <FileAudio size={28} weight="fill" aria-hidden />;
  if (mime === "text/plain" && extensionOf(name) !== "txt") return <FileCode size={28} weight="fill" aria-hidden />;
  if (mime === "application/json") return <FileCode size={28} weight="fill" aria-hidden />;
  return <FileIcon size={28} weight="fill" aria-hidden />;
}

// Fails ziņā, tēmā vai atbildē. Klikšķis atver skatītāju virs lapas (punkts 27), ZIP tikai lejupielādē.
// `viewable={false}`: melnraksts formā, kur fails vēl nav nosūtīts.
export function AttachmentView({
  attachment: a,
  compact = false,
  viewable = true,
  eager = false,
}: {
  attachment: Attachment;
  compact?: boolean;
  viewable?: boolean;
  eager?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const live = useFreshUrl(a);
  const retried = useRef(false);
  const url = live.url;
  const canView = viewable && Boolean(url) && previewKind(a.mime_type, a.file_name) !== "none";
  // Skatītājs atveras ar svaigu saiti: 15 minūšu paraksts varēja beigties, kamēr čats bija atvērts.
  const [gone, setGone] = useState(false);
  const openViewer = () =>
    void live.fresh().then((next) => {
      setGone(!next);
      if (next) setOpen(true);
    });
  // Piekļuve atņemta (izņemts no grupas) vai fails izdzēsts: Storage jaunu saiti vairs nedod.
  const goneNote = gone && (
    <p role="status" className="mt-1 text-sm text-muted">
      Šis fails vairs nav pieejams.
    </p>
  );
  const viewer = canView && (
    <FileViewer attachment={{ ...a, url }} guardClick={live.guardClick} open={open} onClose={() => setOpen(false)} />
  );

  if (isImageMime(a.mime_type)) {
    const box = imageBox(a.width ?? 0, a.height ?? 0, compact ? 160 : 360, compact ? 120 : 320);
    if (!url) return <p className="text-sm text-muted">Attēls neielādējās. Pārlādē lapu.</p>;
    const img = (
      // eslint-disable-next-line @next/next/no-img-element -- parakstīta Supabase saite, Next attēlu optimizācija to nevar kešot
      <img
        src={url}
        alt={a.file_name}
        width={box.width}
        height={box.height}
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        referrerPolicy="no-referrer"
        // Attēls lejā čatā sāk lādēties tikai pēc ritināšanas, kad saite jau var būt novecojusi. Pārparaksta vienreiz.
        onError={() => {
          if (retried.current) return;
          retried.current = true;
          void live.refresh();
        }}
        className="block rounded-[8px] bg-raised object-cover"
        // Šaurā kolonnā attēls sarūk proporcionāli, nevis tiek apgriezts.
        style={{ width: box.width, maxWidth: "100%", height: "auto", aspectRatio: `${box.width} / ${box.height}` }}
      />
    );
    if (!canView) return img;
    return (
      <>
        <button
          type="button"
          onClick={openViewer}
          className={cx("block max-w-full cursor-zoom-in rounded-[8px]", !compact && "mt-1")}
          aria-label={`Atvērt attēlu ${a.file_name}`}
        >
          {img}
        </button>
        {goneNote}
        {viewer}
      </>
    );
  }

  const label = (
    <>
      <span className="text-accent-ink">
        <FileGlyph mime={a.mime_type} name={a.file_name} />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block truncate text-sm font-semibold" title={a.file_name}>
          {a.file_name}
        </span>
        <span className="block text-xs text-muted">{formatBytes(a.size_bytes)}</span>
      </span>
    </>
  );
  return (
    <>
      <div className={cx("mt-1 flex max-w-sm items-center gap-3 rounded-[12px] bg-raised p-2 pl-3", compact && "mt-0", !viewable && "pr-9")}>
        {canView ? (
          <button
            type="button"
            onClick={openViewer}
            className="-my-2 -ml-3 flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-[12px] py-2 pl-3 hover:bg-line"
            aria-label={`Atvērt ${a.file_name}`}
          >
            {label}
          </button>
        ) : (
          label
        )}
        {viewable && url && (
          <a
            href={downloadUrl(url, a.file_name)}
            onClick={live.guardClick((next) => downloadUrl(next, a.file_name), false)}
            rel="noopener noreferrer"
            referrerPolicy="no-referrer"
            className="grid size-11 shrink-0 place-items-center rounded-[8px] text-muted hover:bg-line hover:text-text"
            aria-label={`Lejupielādēt ${a.file_name}`}
          >
            <DownloadSimple size={22} weight="fill" />
          </a>
        )}
        {viewer}
      </div>
      {goneNote}
    </>
  );
}

// Fails formā pirms nosūtīšanas, ar pogu "Noņemt failu". Kamēr augšupielādē, rāda nosaukumu un "Augšupielādē".
export function AttachmentDraft({
  attachment,
  uploading,
  onRemove,
}: {
  attachment: Attachment | null;
  uploading: string | null;
  onRemove: () => void;
}) {
  if (uploading) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted" role="status">
        <span className="size-3 animate-pulse rounded-full bg-accent motion-reduce:animate-none" aria-hidden />
        Augšupielādē {uploading}
      </p>
    );
  }
  if (!attachment) return null;
  return (
    <div className="relative inline-block" data-testid="attachment-draft">
      <AttachmentView attachment={attachment} compact viewable={false} />
      <button type="button" onClick={onRemove} className="group absolute -top-3 -right-3 grid size-11 place-items-center" aria-label="Noņemt failu">
        <span className="grid size-8 place-items-center rounded-full bg-text text-bg group-hover:bg-muted">
          <X size={14} weight="bold" />
        </span>
      </button>
    </div>
  );
}

// Pārklājums, kad virs lauka velk failu.
export function DropHint({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center rounded-[12px] bg-surface/90 ring-2 ring-accent ring-inset">
      <p className="font-semibold">Atlaid šeit, lai pievienotu failu līdz 10 MB</p>
    </div>
  );
}

"use client";

import { DownloadSimple, File as FileIcon, FileArchive, FileCode, FilePdf, X } from "@phosphor-icons/react";
import type { Attachment } from "@/lib/files/attachment";
import { extensionOf, formatBytes, imageBox, isImageMime } from "@/lib/files/inspect";
import { cx } from "@/lib/cx";

function FileGlyph({ mime, name }: { mime: string; name: string }) {
  if (mime === "application/pdf") return <FilePdf size={28} weight="fill" aria-hidden />;
  if (mime === "application/zip") return <FileArchive size={28} weight="fill" aria-hidden />;
  if (mime === "text/plain" && extensionOf(name) !== "txt") return <FileCode size={28} weight="fill" aria-hidden />;
  if (mime === "application/json") return <FileCode size={28} weight="fill" aria-hidden />;
  return <FileIcon size={28} weight="fill" aria-hidden />;
}

// Fails ziņā, tēmā vai atbildē. Attēls ir priekšskatījums, kas atveras pilnā izmērā. Pārējiem ir kartīte ar lejupielādi.
export function AttachmentView({ attachment: a, compact = false }: { attachment: Attachment; compact?: boolean }) {
  if (isImageMime(a.mime_type)) {
    const box = imageBox(a.width ?? 0, a.height ?? 0, compact ? 160 : 360, compact ? 120 : 320);
    const img = (
      // eslint-disable-next-line @next/next/no-img-element -- parakstīta Supabase saite, Next attēlu optimizācija to nevar kešot
      <img
        src={a.url ?? undefined}
        alt={a.file_name}
        width={box.width}
        height={box.height}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="block rounded-[8px] bg-raised object-cover"
        // Šaurā kolonnā attēls sarūk proporcionāli, nevis tiek apgriezts.
        style={{ width: box.width, maxWidth: "100%", height: "auto", aspectRatio: `${box.width} / ${box.height}` }}
      />
    );
    if (!a.url) return <p className="text-sm text-muted">Attēls neielādējās. Pārlādē lapu.</p>;
    return compact ? (
      img
    ) : (
      <a href={a.url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block" aria-label={`Atvērt attēlu ${a.file_name}`}>
        {img}
      </a>
    );
  }
  return (
    <div className={cx("mt-1 flex max-w-sm items-center gap-3 rounded-[12px] bg-raised p-2 pl-3", compact && "mt-0 pr-9")}>
      <span className="text-accent-ink">
        <FileGlyph mime={a.mime_type} name={a.file_name} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold" title={a.file_name}>
          {a.file_name}
        </p>
        <p className="text-xs text-muted">{formatBytes(a.size_bytes)}</p>
      </div>
      {!compact && a.url && (
        <a
          href={a.url}
          rel="noopener noreferrer"
          className="grid size-11 shrink-0 place-items-center rounded-[8px] text-muted hover:bg-line hover:text-text"
          aria-label={`Lejupielādēt ${a.file_name}`}
        >
          <DownloadSimple size={22} weight="fill" />
        </a>
      )}
    </div>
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
      <AttachmentView attachment={attachment} compact />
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

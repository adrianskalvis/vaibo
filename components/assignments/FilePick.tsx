"use client";

import { useRef, useState } from "react";
import { Paperclip } from "@phosphor-icons/react";
import { AttachmentDraft } from "@/components/files/AttachmentView";
import { uploadAttachment } from "@/lib/files/upload";
import { ACCEPT_ATTRIBUTE } from "@/lib/files/inspect";
import type { Attachment } from "@/lib/files/attachment";

// Viens fails uzdevumam vai iesniegumam. Tā pati augšupielāde kā čatā: līdz 10 MB, attēli bez EXIF.
export function FilePick({
  clubId,
  value,
  onChange,
  inputId,
}: {
  clubId: string;
  value: Attachment | null;
  onChange: (a: Attachment | null) => void;
  inputId: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    setUploading(file.name || "fails");
    const res = await uploadAttachment(file, clubId);
    setUploading(null);
    if (inputRef.current) inputRef.current.value = "";
    if (!res.ok) return setError(res.error);
    onChange(res.attachment);
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        className="sr-only"
        onChange={(e) => void pick(e.target.files?.[0])}
      />
      {!value && !uploading && (
        <label
          htmlFor={inputId}
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[12px] bg-raised px-4 text-sm font-semibold hover:bg-line focus-within:ring-2 focus-within:ring-accent"
        >
          <Paperclip weight="bold" size={16} aria-hidden />
          Pievienot failu
        </label>
      )}
      <AttachmentDraft attachment={value} uploading={uploading} onRemove={() => onChange(null)} />
      {error && (
        <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

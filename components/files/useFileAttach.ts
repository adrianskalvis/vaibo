"use client";

import { useCallback, useRef, useState, type ClipboardEvent, type DragEvent, type RefObject } from "react";
import { uploadAttachment, pastedName } from "@/lib/files/upload";
import { looksLikeCode, wrapAsFence } from "@/lib/code/fence";
import type { Attachment } from "@/lib/files/attachment";

interface Options {
  clubId: string;
  // Ielīmēts kods nāk laukā kā ``` bloks kursora vietā.
  insertText: (text: string) => void;
  // Slēptais <input type="file">. Ref pieder komponentei, lai React Compiler var droši lasīt pārējo stāvokli.
  inputRef: RefObject<HTMLInputElement | null>;
}

// Viens fails ziņai: ievilkts, ielīmēts vai izvēlēts. Augšupielāde sākas uzreiz, poga "Sūtīt" gaida, kamēr tā beidzas.
export function useFileAttach({ clubId, insertText, inputRef }: Options) {
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);

  const addFile = useCallback(
    async (file: File) => {
      setError(null);
      setUploading(file.name || "fails");
      const res = await uploadAttachment(file, clubId);
      setUploading(null);
      if (!res.ok) return setError(res.error);
      setAttachment(res.attachment);
    },
    [clubId],
  );

  const clear = useCallback(() => {
    setAttachment(null);
    setError(null);
  }, []);

  // Ja ziņa neaizgāja, fails atgriežas formā.
  const restore = useCallback((a: Attachment) => setAttachment(a), []);

  const hasFiles = (e: DragEvent) => [...e.dataTransfer.types].includes("Files");

  const dropProps = {
    onDragEnter: (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current += 1;
      setDragging(true);
    },
    onDragOver: (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    },
    onDragLeave: (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setDragging(false);
    },
    onDrop: (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth.current = 0;
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) void addFile(file);
    },
  };

  const onPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const file = [...e.clipboardData.files][0];
    if (file) {
      e.preventDefault();
      void addFile(new File([file], pastedName(file), { type: file.type }));
      return;
    }
    const text = e.clipboardData.getData("text/plain");
    if (text && looksLikeCode(text)) {
      e.preventDefault();
      insertText(`${wrapAsFence(text)}\n`);
    }
  };

  const openPicker = () => inputRef.current?.click();

  const onInputChange = (files: FileList | null) => {
    const file = files?.[0];
    if (inputRef.current) inputRef.current.value = "";
    if (file) void addFile(file);
  };

  return { attachment, uploading, error, setError, dragging, dropProps, onPaste, openPicker, onInputChange, clear, restore };
}

"use client";

import { CodeBlock } from "@/components/code/CodeBlock";
import { TEXT_MAX_CHARS, languageFor } from "@/lib/files/preview";
import { MarkdownView } from "./MarkdownView";
import { LoadFailed, Loading } from "./states";
import { readText, useFileContent } from "./useFileContent";

// Teksts, kods un Markdown. HTML fails ir kods ar izcelšanu: tas netiek ielikts lapā kā HTML.
export function TextPreview({ url, fileName, markdown }: { url: string; fileName: string; markdown: boolean }) {
  const load = useFileContent(url, readText);
  if (load.state === "loading") return <Loading />;
  if (load.state === "error") return <LoadFailed />;

  const cut = load.value.length > TEXT_MAX_CHARS;
  const text = cut ? load.value.slice(0, TEXT_MAX_CHARS) : load.value;
  return (
    <div className="pb-4">
      {markdown ? <MarkdownView text={text} /> : <CodeBlock code={text} lang={languageFor(fileName, text.length)} label={fileName} tall />}
      {cut && <p className="mt-2 text-sm text-muted">Te redzams pirmais miljons zīmju. Visu failu redzēsi, ja lejupielādēsi.</p>}
    </div>
  );
}

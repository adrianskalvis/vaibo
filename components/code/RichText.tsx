"use client";

import type { ReactNode } from "react";
import { cx } from "@/lib/cx";
import { splitFences } from "@/lib/code/fence";
import { CodeBlock } from "./CodeBlock";

const TEXT_CLASS = "break-words whitespace-pre-wrap";

// Ziņas teksts ar ``` koda blokiem. Bez blokiem tas ir tas pats <p>, kas līdz šim.
// renderText ļauj saglabāt esošo emoji un lielo emoji attēlošanu teksta gabaliem.
export function RichText({
  text,
  className,
  renderText,
}: {
  text: string;
  className?: string;
  renderText?: (text: string) => ReactNode;
}) {
  const segments = splitFences(text);
  const show = (part: string) => (renderText ? renderText(part) : part);

  if (segments.every((s) => s.type === "text")) {
    return <p className={cx(TEXT_CLASS, className)}>{show(text)}</p>;
  }

  return (
    <div className={cx("min-w-0 space-y-1", className)}>
      {segments.map((segment, i) =>
        segment.type === "text" ? (
          <p key={i} className={TEXT_CLASS}>
            {show(segment.text)}
          </p>
        ) : (
          <CodeBlock key={i} code={segment.code} lang={segment.lang} />
        ),
      )}
    </div>
  );
}

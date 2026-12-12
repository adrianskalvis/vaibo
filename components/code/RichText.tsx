"use client";

import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { cx } from "@/lib/cx";
import { splitFences } from "@/lib/code/fence";
import { parseInline, type InlineNode } from "@/lib/code/inline";
import { CodeBlock } from "./CodeBlock";

const TEXT_CLASS = "break-words whitespace-pre-wrap";

// Viens noformējuma mezgls. Teksts iet caur React, tāpēc HTML ziņā paliek redzams kā teksts.
function renderNode(node: InlineNode, key: number, show: (text: string) => ReactNode): ReactNode {
  switch (node.type) {
    case "text":
      return <Fragment key={key}>{show(node.text)}</Fragment>;
    case "code":
      return (
        <code key={key} className="rounded-[8px] bg-raised px-1 py-0.5 font-mono text-[0.9em]">
          {node.text}
        </code>
      );
    case "bold":
      return (
        <strong key={key} className="font-semibold">
          {node.children.map((child, i) => renderNode(child, i, show))}
        </strong>
      );
    case "link":
      return (
        <a key={key} href={node.href} target="_blank" rel="noopener noreferrer nofollow ugc" className="break-all text-accent-ink underline underline-offset-2">
          {node.text}
        </a>
      );
    case "mention":
      return (
        <Link key={key} href={`/u/${encodeURIComponent(node.username)}`} className="rounded-[8px] bg-accent/15 px-0.5 font-semibold text-accent-ink hover:underline">
          @{node.username}
        </Link>
      );
  }
}

function inline(text: string, show: (text: string) => ReactNode): ReactNode[] {
  return parseInline(text).map((node, i) => renderNode(node, i, show));
}

// Ziņas teksts ar ``` koda blokiem un noformējumu rindā (`kods`, **trekns**, saites, @pieminēšana).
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
    return <p className={cx(TEXT_CLASS, className)}>{inline(text, show)}</p>;
  }

  return (
    <div className={cx("min-w-0 space-y-1", className)}>
      {segments.map((segment, i) =>
        segment.type === "text" ? (
          <p key={i} className={TEXT_CLASS}>
            {inline(segment.text, show)}
          </p>
        ) : (
          <CodeBlock key={i} code={segment.code} lang={segment.lang} />
        ),
      )}
    </div>
  );
}

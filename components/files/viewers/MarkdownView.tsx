"use client";

import { CheckSquare, Square } from "@phosphor-icons/react";
import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { CodeBlock } from "@/components/code/CodeBlock";
import { HIGHLIGHT_MAX_CHARS, PLAIN_TEXT, safeMarkdownHref } from "@/lib/files/preview";

// Markdown fails (README.md) kā noformēts teksts. Drošība (punkts 27):
// - HTML failā netiek izpildīts: react-markdown bez rehype-raw rāda to kā tekstu, <script> lapā nenonāk.
// - Saites tikai https un mailto, atveras jaunā cilnē bez Referer. Pārējās ir parasts teksts.
// - Attēli netiek ielādēti (svešs serveris redzētu skatītāja IP), to vietā ir saite ar aprakstu.
const components: Components = {
  a({ href, children }) {
    const safe = safeMarkdownHref(href);
    if (!safe) return <span>{children}</span>;
    return (
      <a href={safe} target="_blank" rel="noopener noreferrer nofollow" className="text-accent-ink underline underline-offset-2">
        {children}
      </a>
    );
  },
  img({ src, alt }) {
    const safe = typeof src === "string" ? safeMarkdownHref(src) : null;
    const label = `Attēls: ${alt || "bez apraksta"}`;
    if (!safe) return <span className="text-muted">{label}</span>;
    return (
      <a href={safe} target="_blank" rel="noopener noreferrer nofollow" className="text-accent-ink underline underline-offset-2">
        {label}
      </a>
    );
  },
  // Uzdevumu saraksta rūtiņa ("- [x] darbs"): ikona pārlūka pelēkās atspējotās rūtiņas vietā.
  input({ checked, type }) {
    if (type !== "checkbox") return null;
    const Icon = checked ? CheckSquare : Square;
    return (
      <Icon
        size={18}
        weight="fill"
        role="img"
        aria-label={checked ? "Izdarīts" : "Nav izdarīts"}
        className={checked ? "mr-2 inline align-[-3px] text-accent-ink" : "mr-2 inline align-[-3px] text-muted"}
      />
    );
  },
  pre({ children }) {
    return <>{children}</>;
  },
  code({ className, children }) {
    const text = String(children ?? "");
    const lang = /language-([\w+-]+)/.exec(className ?? "")?.[1] ?? null;
    // Bloks ar valodu vai vairākām rindām ir koda bloks ar "Kopēt", pārējais ir kods rindā.
    // Garu bloku neiekrāso un valodu neminē: highlight.js uz 1 MB teksta sastindzina cilni.
    const plain = text.length > HIGHLIGHT_MAX_CHARS ? PLAIN_TEXT : lang;
    if (lang || text.includes("\n")) return <CodeBlock code={text.replace(/\n$/, "")} lang={plain} label={lang ?? undefined} />;
    return <code className="rounded-[8px] bg-raised px-1.5 py-0.5 font-mono text-[0.9em]">{text}</code>;
  },
};

export function MarkdownView({ text }: { text: string }) {
  return (
    <article className="markdown-body pb-4" data-testid="markdown-view">
      <Markdown remarkPlugins={[remarkGfm]} components={components}>
        {text}
      </Markdown>
    </article>
  );
}

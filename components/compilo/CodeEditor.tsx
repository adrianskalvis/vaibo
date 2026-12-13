"use client";

// Vienkāršs koda redaktors ar rindu numuriem. Tab ieliek 2 atstarpes, Cmd/Ctrl+Enter palaiž.
// Monaco nāks ar darbnīcu (BACKLOG 11), Compilo pietiek ar teksta lauku, kas strādā arī telefonā.
import { useRef, type KeyboardEvent } from "react";

const INDENT = "  ";

export function CodeEditor({
  value,
  onChange,
  onRun,
  label,
}: {
  value: string;
  onChange: (next: string) => void;
  onRun: () => void;
  label: string;
}) {
  const area = useRef<HTMLTextAreaElement>(null);
  const gutter = useRef<HTMLDivElement>(null);
  const lines = value.split("\n").length;

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      onRun();
      return;
    }
    if (event.key !== "Tab" || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const el = event.currentTarget;
    const { selectionStart: start, selectionEnd: end } = el;
    const next = value.slice(0, start) + INDENT + value.slice(end);
    onChange(next);
    requestAnimationFrame(() => el.setSelectionRange(start + INDENT.length, start + INDENT.length));
  }

  return (
    <div className="relative flex min-h-0 flex-1 overflow-hidden bg-bg font-mono text-base leading-[1.6] md:text-[13px]">
      <div
        ref={gutter}
        aria-hidden
        className="w-11 shrink-0 select-none overflow-hidden py-3 pr-2 text-right text-muted"
      >
        {Array.from({ length: lines }, (_, i) => (
          <div key={i}>{i + 1}</div>
        ))}
      </div>
      <textarea
        ref={area}
        aria-label={label}
        value={value}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        autoCorrect="off"
        wrap="off"
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        onScroll={(e) => {
          if (gutter.current) gutter.current.scrollTop = e.currentTarget.scrollTop;
        }}
        className="min-h-0 flex-1 resize-none bg-transparent py-3 pr-3 text-text outline-none [tab-size:2]"
      />
    </div>
  );
}

"use client";

// "/" izvēlne čata laukā. Atveras, kad lauks sākas ar "/" un tajā ir tikai burti.
// Bultiņas izvēlas, Enter vai Tab izpilda, Esc aizver. Peles klikšķis neņem fokusu laukam.
import { useId, useMemo, useState, type KeyboardEvent } from "react";
import { commandQuery, matchCommands, type ChatCommand } from "@/lib/chat/commands";
import { cx } from "@/lib/cx";

export function useCommandMenu(body: string, onPick: (command: ChatCommand) => void, popupClass: string) {
  const listId = useId();
  const [active, setActive] = useState(0);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const query = commandQuery(body);
  const items = useMemo(() => (query === null ? [] : matchCommands(query)), [query]);
  const open = items.length > 0 && dismissed !== body;
  const current = Math.min(active, Math.max(items.length - 1, 0));

  const pick = (command: ChatCommand) => {
    setActive(0);
    onPick(command);
  };

  // true, ja taustiņu apstrādāja izvēlne un lauka parastā darbība jāizlaiž.
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>): boolean => {
    if (!open) return false;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((current + step + items.length) % items.length);
      return true;
    }
    if ((e.key === "Enter" && !e.shiftKey) || e.key === "Tab") {
      e.preventDefault();
      pick(items[current]);
      return true;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setDismissed(body);
      return true;
    }
    return false;
  };

  const optionId = (i: number) => `${listId}-${i}`;
  const fieldProps = {
    "aria-controls": open ? listId : undefined,
    "aria-activedescendant": open ? optionId(current) : undefined,
  };

  const popup = open ? (
    <ul
      id={listId}
      role="listbox"
      aria-label="Komandas"
      className={cx("absolute bottom-full z-30 mb-2 max-h-[50vh] overflow-y-auto rounded-[12px] bg-raised p-1 shadow-[var(--shadow-float)]", popupClass)}
    >
      {items.map((c, i) => (
        <li
          key={c.id}
          id={optionId(i)}
          role="option"
          aria-selected={i === current}
          onMouseDown={(e) => {
            e.preventDefault();
            pick(c);
          }}
          onMouseEnter={() => setActive(i)}
          className={cx("flex min-h-11 cursor-pointer items-center gap-3 rounded-[8px] px-3 text-sm", i === current ? "bg-accent text-on-color" : "text-muted")}
        >
          <span className={cx("font-mono font-semibold", i !== current && "text-text")}>
            /{c.name}
            {c.arg && <span className={cx("font-normal", i !== current && "text-muted")}> {c.arg}</span>}
          </span>
          <span className="ml-auto truncate text-xs">{c.description}</span>
        </li>
      ))}
    </ul>
  ) : null;

  return { open, popup, onKeyDown, fieldProps };
}

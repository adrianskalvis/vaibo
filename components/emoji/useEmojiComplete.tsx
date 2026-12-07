"use client";

// ":nosaukums" pabeigšana teksta laukā. Raksti ":uguns" vai ":fire", izvēlies ar bultiņām un Enter vai Tab.
// Pabeigts ":fire:" kļūst par 🔥 uzreiz. Vienādi strādā čatā, foruma tēmā un atbildē.
import { useId, useMemo, useState, type ChangeEvent, type KeyboardEvent, type RefObject } from "react";
import { emojiForShortcode, insertAt, loadEmoji, primaryCode, replaceShortcodes, searchEmoji, shortcodeToken, type Emoji, type ShortcodeToken } from "@/lib/emoji";
import { rememberEmoji } from "@/lib/emoji/recent";
import { emojiName } from "@/components/emoji/EmojiPicker";
import { cx } from "@/lib/cx";

const SUGGESTIONS = 8;
const CLOSED_CODE = /(^|\s):([a-z0-9_+\-āčēģīķļņšūž]{2,}):$/i;

type Field = HTMLTextAreaElement | HTMLInputElement;

// popupClass: novietojums virs lauka. Noklusējums der laukam bez iekšējās atkāpes.
export function useEmojiComplete<T extends Field>(
  ref: RefObject<T | null>,
  value: string,
  setValue: (v: string) => void,
  popupClass = "left-0 w-full max-w-sm",
) {
  const listId = useId();
  const [list, setList] = useState<Emoji[] | null>(null);
  const [token, setToken] = useState<ShortcodeToken | null>(null);
  const [active, setActive] = useState(0);
  const suggestions = useMemo(() => (token && list ? searchEmoji(list, token.query, SUGGESTIONS) : []), [token, list]);
  const open = suggestions.length > 0;

  const ensureList = async () => {
    if (list) return list;
    const loaded = await loadEmoji();
    setList(loaded);
    return loaded;
  };

  const placeCaret = (caret: number) => {
    requestAnimationFrame(() => {
      const el = ref.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(caret, caret);
    });
  };

  const sync = (text: string, caret: number) => {
    const t = shortcodeToken(text, caret);
    setToken(t);
    setActive(0);
    if (t && !list) void ensureList();
  };

  const pick = (emoji: Emoji) => {
    if (!token) return;
    const next = insertAt(value, token.start, token.end, emoji.e);
    rememberEmoji(emoji.e);
    setValue(next.text);
    setToken(null);
    placeCaret(next.caret);
  };

  const onChange = (e: ChangeEvent<T>) => {
    const text = e.target.value;
    const caret = e.target.selectionStart ?? text.length;
    const closed = text.slice(0, caret).match(CLOSED_CODE);
    if (closed && list) {
      const emoji = emojiForShortcode(list, closed[2]);
      if (emoji) {
        const start = caret - closed[2].length - 2;
        const next = insertAt(text, start, caret, emoji);
        rememberEmoji(emoji);
        setValue(next.text);
        setToken(null);
        placeCaret(next.caret);
        return;
      }
    }
    setValue(text);
    sync(text, caret);
  };

  // Atgriež true, ja taustiņu apstrādāja ieteikumi, un lauka parastā darbība (sūtīšana ar Enter) jāizlaiž.
  const onKeyDown = (e: KeyboardEvent<T>): boolean => {
    if (!open) return false;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      setActive((i) => (i + step + suggestions.length) % suggestions.length);
      return true;
    }
    if (e.key === "Enter" || e.key === "Tab") {
      e.preventDefault();
      pick(suggestions[active]);
      return true;
    }
    if (e.key === "Escape") {
      e.preventDefault();
      setToken(null);
      return true;
    }
    return false;
  };

  const onSelect = () => {
    const el = ref.current;
    if (el) sync(el.value, el.selectionStart ?? el.value.length);
  };

  // Pirms sūtīšanas: arī ielīmētie ":kods:" kļūst par emoji.
  const finalize = async (text: string): Promise<string> => {
    if (!/:[^:\s]{2,}:/.test(text)) return text;
    return replaceShortcodes(await ensureList(), text);
  };

  const optionId = (i: number) => `${listId}-${i}`;

  const fieldProps = {
    onChange,
    onSelect,
    onBlur: () => setToken(null),
    // Teksta laukam combobox loma nav atļauta, tāpēc tikai textbox atribūti.
    "aria-autocomplete": "list" as const,
    "aria-controls": open ? listId : undefined,
    "aria-activedescendant": open ? optionId(active) : undefined,
  };

  const popup = open ? (
    <ul
      id={listId}
      role="listbox"
      aria-label="Emoji ieteikumi"
      className={cx("absolute bottom-full z-30 mb-2 overflow-hidden rounded-[12px] bg-raised p-1 shadow-[var(--shadow-float)]", popupClass)}
    >
      {suggestions.map((s, i) => (
        <li
          key={s.e}
          id={optionId(i)}
          role="option"
          aria-selected={i === active}
          // mousedown, lai lauks nezaudē fokusu pirms izvēles.
          onMouseDown={(e) => {
            e.preventDefault();
            pick(s);
          }}
          onMouseEnter={() => setActive(i)}
          className={cx("flex min-h-10 cursor-pointer items-center gap-3 rounded-[8px] px-2 text-sm", i === active ? "bg-accent text-on-color" : "text-muted")}
        >
          <span className="text-xl leading-none" aria-hidden>
            {s.e}
          </span>
          <span className="truncate font-mono text-xs">:{primaryCode(s)}:</span>
          <span className="ml-auto truncate text-xs">{emojiName(s)}</span>
        </li>
      ))}
    </ul>
  ) : null;

  return { fieldProps, onKeyDown, popup, finalize };
}

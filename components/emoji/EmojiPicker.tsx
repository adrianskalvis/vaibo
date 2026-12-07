"use client";

import { useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import {
  Airplane,
  Basketball,
  ClockCounterClockwise,
  Flag,
  Hamburger,
  HandWaving,
  Heart,
  Lightbulb,
  MagnifyingGlass,
  PawPrint,
  Smiley,
  type IconProps,
} from "@phosphor-icons/react";
import { Sheet } from "@/components/ui/Sheet";
import { loadEmoji, primaryCode, searchEmoji, type Emoji } from "@/lib/emoji";
import { LV_KEYWORDS } from "@/lib/emoji/lv";
import { rememberEmoji, useRecentEmoji } from "@/lib/emoji/recent";
import { cx } from "@/lib/cx";

interface Group {
  id: number;
  label: string;
  Icon: ComponentType<IconProps>;
}

const RECENT_ID = -1;
const GROUPS: Group[] = [
  { id: RECENT_ID, label: "Nesen lietotās", Icon: ClockCounterClockwise },
  { id: 0, label: "Sejas", Icon: Smiley },
  { id: 1, label: "Cilvēki", Icon: HandWaving },
  { id: 3, label: "Dzīvnieki un daba", Icon: PawPrint },
  { id: 4, label: "Ēdiens", Icon: Hamburger },
  { id: 5, label: "Vietas", Icon: Airplane },
  { id: 6, label: "Sports un spēles", Icon: Basketball },
  { id: 7, label: "Lietas", Icon: Lightbulb },
  { id: 8, label: "Simboli", Icon: Heart },
  { id: 9, label: "Karogi", Icon: Flag },
];

// Nosaukums ekrāna lasītājam un zem režģa: latviski, ja ir, citādi angļu CLDR nosaukums.
// Ja sarakstā ir frāze, kas sākas ar pirmo vārdu ("zila" un "zila sirds"), nolasa frāzi.
export function emojiName(emoji: Pick<Emoji, "e" | "n">): string {
  const words = LV_KEYWORDS[emoji.e];
  if (!words?.[0]) return emoji.n;
  return words.find((w) => w.startsWith(`${words[0]} `)) ?? words[0];
}

function EmojiCell({ emoji, onPick, onHover }: { emoji: Emoji; onPick: (e: Emoji) => void; onHover: (e: Emoji) => void }) {
  return (
    <button
      type="button"
      onClick={() => onPick(emoji)}
      onMouseEnter={() => onHover(emoji)}
      onFocus={() => onHover(emoji)}
      className="grid aspect-square place-items-center rounded-[8px] text-[1.65rem] leading-none hover:bg-raised focus-visible:bg-raised"
      aria-label={emojiName(emoji)}
    >
      {emoji.e}
    </button>
  );
}

const gridClass = "grid grid-cols-8 gap-0.5 sm:grid-cols-9";

interface EmojiPickerProps {
  onPick: (emoji: string) => void;
}

// Izvēlne: meklēšana, nesen lietotās un 9 kategorijas. Dati ielādējas, kad izvēlne pirmo reizi atveras.
export function EmojiPicker({ onPick }: EmojiPickerProps) {
  const [list, setList] = useState<Emoji[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState<number>(0);
  const [hovered, setHovered] = useState<Emoji | null>(null);
  const recent = useRecentEmoji();
  const scrollRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    loadEmoji()
      .then((l) => alive && setList(l))
      .catch(() => alive && setFailed(true));
    // Telefonā fokuss uzreiz atvērtu tastatūru pāri izvēlnei, tāpēc tikai ar peli.
    if (window.matchMedia("(pointer: fine)").matches) searchRef.current?.focus();
    return () => {
      alive = false;
    };
  }, []);

  const byChar = useMemo(() => new Map((list ?? []).map((e) => [e.e, e])), [list]);
  const recentEmoji = useMemo(() => recent.map((c) => byChar.get(c)).filter((e): e is Emoji => Boolean(e)), [recent, byChar]);
  const groups = useMemo(() => GROUPS.filter((g) => g.id !== RECENT_ID || recentEmoji.length > 0), [recentEmoji.length]);
  const results = useMemo(() => (list && query.trim() ? searchEmoji(list, query) : null), [list, query]);

  const pick = (emoji: Emoji) => {
    rememberEmoji(emoji.e);
    onPick(emoji.e);
  };

  const jump = (id: number) => {
    setQuery("");
    setActive(id);
    requestAnimationFrame(() => {
      const box = scrollRef.current;
      const el = box?.querySelector<HTMLElement>(`[data-group="${id}"]`);
      // Konteiners ir `relative`, tāpēc offsetTop jau ir mērīts no tā augšmalas.
      if (box && el) box.scrollTo({ top: el.offsetTop });
    });
  };

  const onScroll = () => {
    const box = scrollRef.current;
    if (!box || results) return;
    const top = box.scrollTop + 8;
    const current = [...box.querySelectorAll<HTMLElement>("[data-group]")].filter((s) => s.offsetTop <= top).pop();
    if (current) setActive(Number(current.dataset.group));
  };

  const shown = hovered ?? results?.[0] ?? null;

  return (
    <div className="pb-1">
      <label className="flex items-center gap-2 rounded-[12px] bg-raised px-3 focus-within:ring-2 focus-within:ring-accent">
        <MagnifyingGlass size={18} weight="bold" className="shrink-0 text-muted" aria-hidden />
        <span className="sr-only">Meklēt emoji</span>
        <input
          ref={searchRef}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && results?.[0]) {
              e.preventDefault();
              pick(results[0]);
            }
          }}
          placeholder="Meklē: sirds, uguns, fire"
          className="min-h-11 w-full bg-transparent outline-none placeholder:text-muted focus-visible:outline-none!"
          maxLength={40}
        />
      </label>

      <nav aria-label="Emoji kategorijas" className="mt-2 flex gap-0.5 overflow-x-auto thin-scroll">
        {groups.map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => jump(id)}
            aria-label={label}
            aria-current={!results && active === id ? "true" : undefined}
            className={cx(
              "grid size-9 shrink-0 place-items-center rounded-[8px] sm:size-10",
              !results && active === id ? "bg-raised text-text" : "text-muted hover:text-text",
            )}
          >
            <Icon size={20} weight="fill" />
          </button>
        ))}
      </nav>

      <div ref={scrollRef} onScroll={onScroll} className="relative mt-1 h-[min(18rem,40vh)] overflow-y-auto overscroll-contain thin-scroll">
        {failed ? (
          <p className="p-4 text-sm text-muted">Emoji neielādējās. Aizver un atver vēlreiz.</p>
        ) : !list ? (
          <p className="p-4 text-sm text-muted" role="status">
            Ielādēju emoji
          </p>
        ) : results ? (
          results.length === 0 ? (
            <p className="p-4 text-sm text-muted">Nekā neatradu. Pamēģini angliski, piemēram &quot;cat&quot;.</p>
          ) : (
            <div className={gridClass}>
              {results.map((e) => (
                <EmojiCell key={e.e} emoji={e} onPick={pick} onHover={setHovered} />
              ))}
            </div>
          )
        ) : (
          groups.map((g) => {
            const items = g.id === RECENT_ID ? recentEmoji : list.filter((e) => e.g === g.id);
            return (
              <section key={g.id} data-group={g.id} aria-label={g.label}>
                <h3 className="sticky top-0 z-10 bg-surface py-1.5 text-xs font-semibold text-muted">{g.label}</h3>
                <div className={gridClass}>
                  {items.map((e) => (
                    <EmojiCell key={e.e} emoji={e} onPick={pick} onHover={setHovered} />
                  ))}
                </div>
              </section>
            );
          })
        )}
      </div>

      {/* Redzamā rindā tikai latviešu nosaukums vai īskods. Angļu nosaukums paliek ekrāna lasītājam. */}
      <p
        className={cx(
          "min-h-9 items-center gap-2 border-t border-line/60 pt-1.5 text-sm text-muted",
          shown ? "flex" : "hidden [@media(hover:hover)]:flex",
        )}
        aria-hidden
      >
        {shown ? (
          <>
            <span className="text-xl leading-none">{shown.e}</span>
            <span className="truncate">
              {LV_KEYWORDS[shown.e] && `${emojiName(shown)} `}
              <span className="font-mono text-xs">:{primaryCode(shown)}:</span>
            </span>
          </>
        ) : (
          "Uzbrauc ar peli, lai redzētu nosaukumu"
        )}
      </p>
    </div>
  );
}

interface EmojiSheetProps extends EmojiPickerProps {
  open: boolean;
  onClose: () => void;
  title?: string;
}

// Izvēlne logā, kas iebrauc no apakšas (DIZAINS.md "Jaunais saturs čatā"). Pēc izvēles aizveras.
export function EmojiSheet({ open, onClose, onPick, title = "Emoji" }: EmojiSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <EmojiPicker
        onPick={(e) => {
          onPick(e);
          onClose();
        }}
      />
    </Sheet>
  );
}

"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { CalendarBlank, ChatsCircle, MagnifyingGlass, UserCircle, UsersThree, X } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { Avatar } from "@/components/ui/Avatar";
import { search, type SearchHit, type SearchKind } from "@/lib/actions/search";
import { cx } from "@/lib/cx";
import { OPEN_SEARCH_EVENT, isSearchShortcut } from "@/lib/search-event";

const DEBOUNCE_MS = 200;
const MAX_QUERY = 60;

const KIND_LABEL: Record<SearchKind, string> = { person: "Cilvēks", group: "Grupa", topic: "Tēma", event: "Pasākums" };
const KIND_ICON = { person: UserCircle, group: UsersThree, topic: ChatsCircle, event: CalendarBlank } as const;

const noopSubscribe = () => () => {};
const useIsClient = () => useSyncExternalStore(noopSubscribe, () => true, () => false);

// Cmd+K / Ctrl+K: meklē cilvēkus, grupas, tēmas un pasākumus. Bultiņas izvēlas, Enter atver, Esc aizver.
export function SearchPalette({ initialOpen = false }: { initialOpen?: boolean }) {
  const router = useRouter();
  const isClient = useIsClient();
  const listId = useId();
  const [open, setOpen] = useState(initialOpen);
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState<SearchHit[]>([]);
  const [active, setActive] = useState(0);
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const inputRef = useRef<HTMLInputElement>(null);
  const openerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (isSearchShortcut(e)) {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    const onOpen = () => setOpen(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
    };
  }, []);

  // Atverot fokuss laukā, aizverot atpakaļ uz pogu, kas atvēra.
  useEffect(() => {
    if (!open) return;
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = requestAnimationFrame(() => inputRef.current?.focus());
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      cancelAnimationFrame(frame);
      document.body.style.overflow = prev;
      if (openerRef.current?.isConnected) openerRef.current.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const q = query.trim();
    if (q.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      setStatus("loading");
      const res = await search(q);
      if (cancelled) return;
      setHits(res.ok ? (res.data ?? []) : []);
      setStatus(res.ok ? "idle" : "error");
      setActive(0);
    }, DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, open]);

  const close = () => {
    setOpen(false);
    setQuery("");
    setHits([]);
    setStatus("idle");
  };

  const go = (hit: SearchHit | undefined) => {
    if (!hit) return;
    close();
    router.push(hit.href);
  };

  const shown = query.trim().length >= 2 ? hits : [];
  const statusMessage =
    query.trim().length < 2
      ? "Ieraksti vismaz 2 burtus."
      : status === "error"
        ? "Meklēšana neizdevās. Pamēģini vēlreiz."
        : status === "loading" && shown.length === 0
          ? "Meklēju..."
          : shown.length === 0
            ? "Nekas neatradās. Pamēģini citu vārdu."
            : null;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => (shown.length ? (i + 1) % shown.length : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => (shown.length ? (i - 1 + shown.length) % shown.length : 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      go(shown[active]);
    } else if (e.key === "Tab") {
      // Logā ir viens lauks: Tab paliek tajā, rezultātus izvēlas ar bultiņām.
      e.preventDefault();
      inputRef.current?.focus();
    }
  };

  if (!isClient || !open) return null;

  return createPortal(
    <div className="fixed inset-0 z-[60] flex items-start justify-center px-3 pt-[12vh]" onKeyDown={onKeyDown}>
      <div className="absolute inset-0 bg-black/50" onClick={close} aria-hidden />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Meklēt"
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", duration: 0.3, bounce: 0.2 }}
        className="relative w-full max-w-xl overflow-hidden rounded-[20px] bg-surface shadow-[var(--shadow-float)]"
      >
        <div className="flex items-center gap-2 border-b border-line/60 px-4">
          <MagnifyingGlass size={20} className="shrink-0 text-muted" aria-hidden />
          <input
            ref={inputRef}
            value={query}
            maxLength={MAX_QUERY}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Meklē cilvēkus, grupas, tēmas"
            aria-label="Meklēt"
            role="combobox"
            aria-expanded={shown.length > 0}
            aria-controls={listId}
            aria-activedescendant={shown[active] ? `${listId}-${active}` : undefined}
            className="min-h-14 w-full text-ellipsis bg-transparent text-base outline-none placeholder:text-muted"
            // Globālais :focus-visible rāmis ir ārpus Tailwind slāņiem. Lauks ir vienīgais logā, tāpēc rāmi noņem.
            style={{ outline: "none" }}
          />
          <kbd className="hidden rounded-[6px] bg-raised px-1.5 py-0.5 text-xs text-muted sm:block">Esc</kbd>
          <button type="button" aria-label="Aizvērt" onClick={close} className="grid size-11 shrink-0 place-items-center rounded-[12px] text-muted sm:hidden">
            <X size={20} weight="bold" aria-hidden />
          </button>
        </div>
        <ul id={listId} role="listbox" aria-label="Rezultāti" className="max-h-[50vh] overflow-y-auto p-2 thin-scroll">
          {shown.map((hit, i) => {
            const Icon = KIND_ICON[hit.kind];
            return (
              <li
                key={`${hit.kind}-${hit.id}`}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                onMouseEnter={() => setActive(i)}
                onClick={() => go(hit)}
                className={cx("flex min-h-11 cursor-pointer items-center gap-3 rounded-[12px] px-3", i === active && "bg-raised")}
              >
                {hit.kind === "person" ? (
                  <Avatar name={hit.label} src={hit.avatar} userId={hit.id} size={20} className="shrink-0" />
                ) : (
                  <Icon weight="fill" size={20} className="shrink-0 text-muted" aria-hidden />
                )}
                <span className="min-w-0 flex-1 truncate font-semibold">{hit.label}</span>
                <span className="shrink-0 text-xs text-muted">{hit.hint ? `${KIND_LABEL[hit.kind]}, ${hit.hint}` : KIND_LABEL[hit.kind]}</span>
              </li>
            );
          })}
        </ul>
        {statusMessage && (
          <p className="px-5 pb-3 text-sm text-muted" role="status">
            {statusMessage}
          </p>
        )}
      </motion.div>
    </div>,
    document.body,
  );
}

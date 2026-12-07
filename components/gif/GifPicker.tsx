"use client";

import { useEffect, useRef, useState } from "react";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { Sheet } from "@/components/ui/Sheet";
import { GIF_CATEGORIES, gifSrc, type Gif, type GifCategory } from "@/lib/gif";
import { cx } from "@/lib/cx";

const PAGE = 24;
const DEBOUNCE_MS = 350;

type Status = "loading" | "ready" | "error" | "disabled";

interface Result {
  key: string;
  status: Status;
  gifs: Gif[];
  error: string | null;
  more: boolean;
}

interface GifResponse {
  ok: boolean;
  data?: Gif[];
  error?: string;
  disabled?: boolean;
}

async function fetchGifs(query: string, category: GifCategory, offset: number, signal: AbortSignal): Promise<GifResponse> {
  const params = new URLSearchParams(query ? { q: query } : { kategorija: category });
  if (offset) params.set("offset", String(offset));
  const res = await fetch(`/api/gif?${params}`, { signal });
  return (await res.json()) as GifResponse;
}

// GIF izvēlne: meklēšana un 5 kategorijas. Rezultāti nāk no /api/gif (GIPHY ar rating=pg).
export function GifPicker({ onPick }: { onPick: (gif: Gif) => void }) {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<GifCategory>("populari");
  // Rezultāts zina, kuram vaicājumam tas pieder. Kamēr atslēga nesakrīt, rāda ielādi (bez setState efektā).
  const key = `${query}|${category}`;
  const [result, setResult] = useState<Result>({ key: "", status: "loading", gifs: [], error: null, more: false });
  const searchRef = useRef<HTMLInputElement>(null);
  const loadMoreRef = useRef<AbortController | null>(null);
  const loading = result.key !== key;
  const status: Status = loading ? "loading" : result.status;
  const { gifs, error, more } = result;

  useEffect(() => {
    // Telefonā fokuss uzreiz atvērtu tastatūru pāri izvēlnei, tāpēc tikai ar peli.
    if (window.matchMedia("(pointer: fine)").matches) searchRef.current?.focus();
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setQuery(input.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [input]);

  useEffect(() => {
    const ctrl = new AbortController();
    loadMoreRef.current?.abort();
    fetchGifs(query, category, 0, ctrl.signal)
      .then((res) => {
        if (res.disabled) return setResult({ key, status: "disabled", gifs: [], error: null, more: false });
        if (!res.ok) return setResult((prev) => ({ ...prev, key, status: "error", error: res.error ?? "GIF neielādējās. Pamēģini vēlreiz." }));
        const list = res.data ?? [];
        setResult({ key, status: "ready", gifs: list, error: null, more: list.length >= PAGE });
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        console.error("gif picker", err);
        setResult((prev) => ({ ...prev, key, status: "error", error: "GIF neielādējās. Pārbaudi internetu." }));
      });
    return () => ctrl.abort();
  }, [key, query, category]);

  const loadMore = () => {
    const ctrl = new AbortController();
    loadMoreRef.current = ctrl;
    setResult((prev) => ({ ...prev, more: false }));
    fetchGifs(query, category, gifs.length, ctrl.signal)
      .then((res) => {
        const next = res.ok ? (res.data ?? []) : [];
        setResult((prev) =>
          prev.key !== key
            ? prev
            : { ...prev, gifs: [...prev.gifs, ...next.filter((g) => !prev.gifs.some((p) => p.id === g.id))], more: next.length >= PAGE },
        );
      })
      .catch(() => setResult((prev) => (prev.key === key ? { ...prev, more: true } : prev)));
  };

  if (status === "disabled") {
    return <p className="pb-6 text-sm text-muted">GIF vēl nav pieslēgti.</p>;
  }

  return (
    <div className="pb-1">
      <label className="flex items-center gap-2 rounded-[12px] bg-raised px-3 focus-within:ring-2 focus-within:ring-accent">
        <MagnifyingGlass size={18} weight="bold" className="shrink-0 text-muted" aria-hidden />
        <span className="sr-only">Meklēt GIF</span>
        <input
          ref={searchRef}
          type="search"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Meklē angliski: cat, deploy, facepalm"
          className="min-h-11 w-full bg-transparent outline-none placeholder:text-muted focus-visible:outline-none!"
          maxLength={50}
        />
      </label>

      <div role="group" aria-label="GIF kategorijas" className="mt-2 flex gap-1 overflow-x-auto thin-scroll">
        {GIF_CATEGORIES.map((c) => {
          const active = !query && category === c.slug;
          return (
            <button
              key={c.slug}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setInput("");
                setQuery("");
                setCategory(c.slug);
              }}
              className={cx("min-h-11 shrink-0 rounded-[8px] px-3 text-sm font-medium", active ? "bg-accent text-on-color" : "bg-raised text-muted hover:text-text")}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      <div className="relative mt-2 h-[min(22rem,45vh)] overflow-y-auto overscroll-contain thin-scroll">
        {status === "error" ? (
          <p className="p-4 text-sm text-muted" role="alert">
            {error}
          </p>
        ) : loading && gifs.length === 0 ? (
          <p className="p-4 text-sm text-muted" role="status">
            Ielādēju GIF
          </p>
        ) : status === "ready" && gifs.length === 0 ? (
          <p className="p-4 text-sm text-muted">Nekā neatradu. GIPHY saprot angliski, pamēģini &quot;cat&quot;.</p>
        ) : (
          <>
            <ul className={cx("columns-2 gap-1.5 sm:columns-3", loading && "opacity-60")} aria-label="GIF">
              {gifs.map((g) => (
                <li key={g.id} className="mb-1.5 break-inside-avoid">
                  <button
                    type="button"
                    onClick={() => onPick(g)}
                    className="block w-full overflow-hidden rounded-[8px] bg-raised focus-visible:ring-2 focus-visible:ring-accent"
                    style={{ aspectRatio: `${g.width} / ${g.height}` }}
                    aria-label={g.title || "GIF"}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element -- animēts GIPHY sīktēls */}
                    <img src={gifSrc(g.id, "thumb")} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" className="size-full object-cover" />
                  </button>
                </li>
              ))}
            </ul>
            {more && (
              <button type="button" onClick={loadMore} className="mb-2 min-h-11 w-full rounded-[12px] bg-raised text-sm font-medium text-muted hover:text-text">
                Rādīt vēl
              </button>
            )}
          </>
        )}
      </div>
      <p className="border-t border-line/60 pt-1.5 text-right text-xs text-muted">GIF no GIPHY</p>
    </div>
  );
}

interface GifSheetProps {
  open: boolean;
  onClose: () => void;
  onPick: (gif: Gif) => void;
  title?: string;
}

// Izvēlne logā, kas iebrauc no apakšas, kā emoji izvēlne. Pēc izvēles aizveras.
export function GifSheet({ open, onClose, onPick, title = "GIF" }: GifSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <GifPicker
        onPick={(g) => {
          onPick(g);
          onClose();
        }}
      />
    </Sheet>
  );
}

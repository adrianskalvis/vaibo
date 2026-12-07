"use client";

import { useEffect, useState } from "react";
import { ArrowSquareOut, CheckCircle, X } from "@phosphor-icons/react";

interface Result {
  title: string;
  link: string;
  score: number;
  answer_count: number;
  is_answered: boolean;
  tags: string[];
}

// Stack Overflow meklēšana sānu panelī. Platā ekrānā blakus čatam, šaurā pāri tam.
export function SearchPanel({ initialQuery, onClose }: { initialQuery: string; onClose: () => void }) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<Result[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const run = async (q: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/so?q=${encodeURIComponent(q)}`);
      const json = (await res.json()) as { ok: boolean; data?: Result[]; error?: string };
      if (!json.ok) throw new Error(json.error);
      setResults(json.data ?? []);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "Meklēšana neizdevās.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Meklē, kad mainās vaicājums. setLoading ir šīs pašas ielādes stāvoklis.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void run(initialQuery);
  }, [initialQuery]);

  return (
    <aside
      aria-label="Stack Overflow meklēšana"
      className="fixed inset-0 z-40 flex flex-col bg-surface md:static md:inset-auto md:z-auto md:w-80 md:shrink-0 md:border-l md:border-line/50"
    >
      <div className="flex items-center gap-2 border-b border-line/50 p-3">
        <form
          className="flex-1"
          onSubmit={(e) => {
            e.preventDefault();
            if (query.trim()) void run(query.trim());
          }}
        >
          <label htmlFor="so-q" className="sr-only">
            Meklēt Stack Overflow
          </label>
          <input
            id="so-q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="min-h-10 w-full rounded-[12px] bg-raised px-3 text-sm outline-none focus:ring-2 focus:ring-accent"
          />
        </form>
        <button onClick={onClose} className="grid size-10 place-items-center rounded-[12px] text-muted hover:bg-raised" aria-label="Aizvērt meklēšanu">
          <X size={18} weight="bold" />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto p-3 thin-scroll">
        {loading && <p className="text-sm text-muted">Meklēju Stack Overflow.</p>}
        {error && <p className="text-sm text-[var(--kirsis-ink)]">{error}</p>}
        {results && results.length === 0 && !loading && <p className="text-sm text-muted">Nekas neatradās. Pamēģini angliski.</p>}
        <ul className="space-y-2">
          {results?.map((r) => (
            <li key={r.link}>
              <a href={r.link} target="_blank" rel="noopener noreferrer" className="block rounded-[12px] bg-raised p-3 hover:bg-line">
                <p className="text-sm font-semibold">{r.title}</p>
                <p className="mt-1 flex items-center gap-2 text-xs text-muted">
                  {r.is_answered && <CheckCircle weight="fill" size={14} className="text-[var(--zale-ink)]" aria-label="atbildēts" />}
                  {r.answer_count} atbildes, {r.score} balsis
                  <ArrowSquareOut size={12} className="ml-auto" aria-hidden />
                </p>
              </a>
            </li>
          ))}
        </ul>
      </div>
      <p className="border-t border-line/50 p-3 text-xs text-muted">Rezultāti no Stack Overflow (CC BY-SA).</p>
    </aside>
  );
}

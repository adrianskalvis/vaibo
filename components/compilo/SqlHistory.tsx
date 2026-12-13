"use client";

// Compilo SQL "Vēsture" (BACKLOG 32): klikšķis ieliek vaicājumu redaktorā, palaist var ar "Palaist".
export function SqlHistory({ items, onPick }: { items: string[]; onPick: (query: string) => void }) {
  return (
    <details className="order-last border-t border-line/50 md:order-none md:border-t-0 border-b border-line/50 px-3 py-2 text-sm" data-testid="sql-history">
      <summary className="min-h-11 md:min-h-9 cursor-pointer content-center font-semibold text-muted">Vēsture ({items.length})</summary>
      {items.length === 0 && <p className="py-1 text-muted">Te nonāks vaicājumi, kas izpildās bez kļūdām.</p>}
      <ul className="flex max-h-56 flex-col overflow-auto py-1">
        {items.map((q) => (
          <li key={q}>
            <button
              type="button"
              onClick={() => onPick(q)}
              title={q}
              className="block min-h-11 w-full truncate rounded-[8px] px-2 text-left font-mono text-[13px] hover:bg-raised md:min-h-9"
            >
              {q.replace(/\s+/g, " ")}
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}

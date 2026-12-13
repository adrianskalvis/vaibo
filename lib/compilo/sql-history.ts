// Compilo SQL "Vēsture" (BACKLOG 32): pēdējie izdevušies vaicājumi šajā pārlūkā, katram kontam savs saraksts.
export const SQL_HISTORY_MAX = 20;
export const SQL_HISTORY_MAX_CHARS = 5000;
const KEY = "compilo:sql-history:";
export const GUEST_OWNER = "viesis";

// Viesa vēsture ir tikai šajā cilnē (sessionStorage): skolas datoru dala daudzi viesi.
function storage(owner: string): Storage {
  // Atslēga ir īpašnieks vai "<īpašnieks>:db2" (lib/compilo/sql-databases.ts).
  return owner === GUEST_OWNER || owner.startsWith(`${GUEST_OWNER}:`) ? sessionStorage : localStorage;
}

// Jaunākais pirmais, bez dublikātiem, ne vairāk par 20. Garu vaicājumu vēsturē neliek.
export function addToHistory(list: readonly string[], query: string): string[] {
  const q = query.trim();
  if (!q || q.length > SQL_HISTORY_MAX_CHARS) return [...list];
  return [q, ...list.filter((item) => item !== q)].slice(0, SQL_HISTORY_MAX);
}

export function loadHistory(owner: string): string[] {
  try {
    const value: unknown = JSON.parse(storage(owner).getItem(KEY + owner) ?? "[]");
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string").slice(0, SQL_HISTORY_MAX) : [];
  } catch {
    return [];
  }
}

export function saveHistory(owner: string, list: readonly string[]): void {
  try {
    storage(owner).setItem(KEY + owner, JSON.stringify(list));
  } catch {
    // Privātā režīmā vēsture paliek tikai lapā.
  }
}

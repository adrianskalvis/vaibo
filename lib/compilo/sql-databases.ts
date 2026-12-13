// Compilo SQL "Jauna datubāze" (BACKLOG 32): līdz 3 datubāzēm kontam. Katrai ir sava vieta pārlūka IndexedDB,
// sava vēsture un savs mākoņa fails <id>/<vieta>.tar.gz (migrācija v41). Nosaukumi ir fiksēti, lai citā datorā
// sarakstu var atjaunot tikai no mākoņa failu nosaukumiem.
export const SQL_SLOTS = ["main", "db2", "db3"] as const;
export type SqlSlot = (typeof SQL_SLOTS)[number];
export type SqlDbState = { slots: SqlSlot[]; active: SqlSlot };

const KEY = "compilo:sql:dbs:";
const LABELS: Record<SqlSlot, string> = { main: "Galvenā", db2: "Datubāze 2", db3: "Datubāze 3" };
export const DEFAULT_DB_STATE: SqlDbState = { slots: ["main"], active: "main" };

export function isSqlSlot(value: unknown): value is SqlSlot {
  return typeof value === "string" && (SQL_SLOTS as readonly string[]).includes(value);
}

export function slotLabel(slot: SqlSlot): string {
  return LABELS[slot];
}

// Galvenās datubāzes atslēga ir tikai īpašnieks, lai līdzšinējie dati, vēsture un mākoņa stāvoklis paliek vietā.
export function slotKey(owner: string, slot: SqlSlot): string {
  return slot === "main" ? owner : `${owner}:${slot}`;
}

export function slotFile(slot: SqlSlot): string {
  return `${slot}.tar.gz`;
}

// Saraksts vienmēr satur galveno, ir SQL_SLOTS secībā un bez dublikātiem. Aktīvā ir sarakstā.
export function normalizeDbState(raw: unknown): SqlDbState {
  const value = (raw ?? {}) as { slots?: unknown; active?: unknown };
  const listed = Array.isArray(value.slots) ? value.slots.filter(isSqlSlot) : [];
  const slots = SQL_SLOTS.filter((s) => s === "main" || listed.includes(s));
  const active = isSqlSlot(value.active) && slots.includes(value.active) ? value.active : "main";
  return { slots, active };
}

export function nextFreeSlot(state: SqlDbState): SqlSlot | null {
  return SQL_SLOTS.find((s) => !state.slots.includes(s)) ?? null;
}

export function addSlot(state: SqlDbState): SqlDbState {
  const slot = nextFreeSlot(state);
  return slot ? normalizeDbState({ slots: [...state.slots, slot], active: slot }) : state;
}

// Galveno nevar izdzēst, to var tikai atiestatīt.
export function removeSlot(state: SqlDbState, slot: SqlSlot): SqlDbState {
  if (slot === "main") return state;
  return normalizeDbState({ slots: state.slots.filter((s) => s !== slot), active: state.active === slot ? "main" : state.active });
}

// Citā datorā: datubāzes, kuru faili ir mākonī, parādās sarakstā.
export function mergeRemoteSlots(state: SqlDbState, remoteFiles: readonly string[]): SqlDbState {
  const remote = SQL_SLOTS.filter((s) => remoteFiles.includes(slotFile(s)));
  return normalizeDbState({ slots: [...state.slots, ...remote], active: state.active });
}

// Viesa saraksts ir tikai šajā cilnē (sessionStorage), kā viesa vēsture: skolas datoru dala daudzi viesi.
function storage(owner: string): Storage {
  return owner === "viesis" ? sessionStorage : localStorage;
}

export function loadDbState(owner: string): SqlDbState {
  try {
    return normalizeDbState(JSON.parse(storage(owner).getItem(KEY + owner) ?? "null"));
  } catch {
    return DEFAULT_DB_STATE;
  }
}

export function saveDbState(owner: string, state: SqlDbState): void {
  try {
    storage(owner).setItem(KEY + owner, JSON.stringify(state));
  } catch {
    // Privātā režīmā saraksts paliek tikai lapā.
  }
}

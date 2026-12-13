// Compilo SQL datubāzes momentuzņēmums pārlūka IndexedDB (BACKLOG 32). Atslēga ir lietotāja id vai "viesis",
// lai uz kopīga datora katram kontam ir sava datubāze.
const DB_NAME = "vaibo-compilo";
const STORE = "sql";

function openStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await openStore();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = action(db.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result as T);
      request.onerror = () => reject(request.error);
    });
  } finally {
    db.close();
  }
}

export function loadSqlSnapshot(owner: string): Promise<Blob | null> {
  return withStore<Blob | undefined>("readonly", (s) => s.get(owner)).then((b) => (b instanceof Blob ? b : null));
}

export function saveSqlSnapshot(owner: string, snapshot: Blob): Promise<void> {
  return withStore<void>("readwrite", (s) => s.put(snapshot, owner));
}

export function deleteSqlSnapshot(owner: string): Promise<void> {
  return withStore<void>("readwrite", (s) => s.delete(owner));
}

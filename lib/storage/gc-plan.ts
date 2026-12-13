// Storage tīrīšanas plāns (BACKLOG K, cikls 18). Tīra funkcija, lai to var pārbaudīt bez Supabase.
// Ievade: faila rindas no attachments_gc_candidates un objekti bez atsauces no storage_gc_orphans (migrācija v16).
// Izvade: rindas, ko dzēst, un objekti pa spaiņiem, sadalīti pa REMOVE_BATCH, jo Storage API remove pieņem sarakstu.

// compilo-sql: SQL datubāzes mākoņa kopija lietotājam, kura konts izdzēsts (migrācija v38b).
export const GC_BUCKETS = ["attachments", "avatars", "compilo-sql"] as const;
export type GcBucket = (typeof GC_BUCKETS)[number];

export const REMOVE_BATCH = 100;

export type AttachmentCandidate = { id: string; path: string; reason: string };
export type OrphanObject = { bucket: string; name: string };

export type GcPlan = {
  attachmentIds: readonly string[];
  removals: readonly { bucket: GcBucket; names: readonly string[] }[];
  skipped: readonly OrphanObject[];
};

const isGcBucket = (b: string): b is GcBucket => (GC_BUCKETS as readonly string[]).includes(b);

function chunk<T>(items: readonly T[], size: number): T[][] {
  return Array.from({ length: Math.ceil(items.length / size) }, (_, i) => items.slice(i * size, (i + 1) * size));
}

// Faila rindas objekts tiek dzēsts kopā ar rindu. Objekts, kas parādās abos sarakstos, tiek dzēsts vienreiz.
// Spaiņi ārpus GC_BUCKETS netiek aiztikti, pat ja funkcija tos kādreiz atgrieztu.
export function planGc(candidates: readonly AttachmentCandidate[], orphans: readonly OrphanObject[]): GcPlan {
  const namesFor = (bucket: GcBucket): string[] => {
    const fromRows = bucket === "attachments" ? candidates.map((c) => c.path) : [];
    const fromOrphans = orphans.filter((o) => o.bucket === bucket).map((o) => o.name);
    return [...new Set([...fromRows, ...fromOrphans])].sort();
  };
  const removals = GC_BUCKETS.flatMap((bucket) =>
    chunk(namesFor(bucket), REMOVE_BATCH).map((names) => ({ bucket, names })),
  );
  return {
    attachmentIds: [...new Set(candidates.map((c) => c.id))],
    removals,
    skipped: orphans.filter((o) => !isGcBucket(o.bucket)),
  };
}

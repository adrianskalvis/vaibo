// `npm run storage:gc`: Storage tīrīšana (BACKLOG K, cikls 18, migrācija v16).
// Bez karoga tikai parāda, ko dzēstu. `npm run storage:gc -- --apply` dzēš.
// `--min-age <intervāls>` (piemēram `0 seconds`) der tikai skatīšanai, ar --apply vecums vienmēr ir noklusētais.
// Savienojums: NEXT_PUBLIC_SUPABASE_URL un SUPABASE_SERVICE_ROLE_KEY no vides (GitHub Action) vai .env.local.
// Vērtības netiek izdrukātas. Izdrukā tikai skaitus.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { adminClient } from "./demo/env";
import { planGc, type AttachmentCandidate, type OrphanObject } from "../lib/storage/gc-plan";

const APPLY = process.argv.includes("--apply");
const minAgeArg = process.argv[process.argv.indexOf("--min-age") + 1];
const MIN_AGE = !APPLY && process.argv.includes("--min-age") ? minAgeArg : undefined;

function client(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && key) return createClient(url, key, { auth: { persistSession: false } });
  return adminClient();
}

function countBy<T>(items: readonly T[], key: (item: T) => string): Record<string, number> {
  return items.reduce<Record<string, number>>((acc, item) => ({ ...acc, [key(item)]: (acc[key(item)] ?? 0) + 1 }), {});
}

async function rpcRows<T>(sb: SupabaseClient, fn: string, args: Record<string, string>): Promise<T[]> {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(`${fn}: ${error.message}`);
  return (data ?? []) as T[];
}

const orphanArgs = (): Record<string, string> => (MIN_AGE ? { p_min_age: MIN_AGE } : {});

// Skats: abi saraksti, nekas netiek mainīts.
async function preview(sb: SupabaseClient) {
  const [candidates, orphans] = await Promise.all([
    rpcRows<AttachmentCandidate>(sb, "attachments_gc_candidates", MIN_AGE ? { p_unlinked_age: MIN_AGE } : ({} as Record<string, string>)),
    rpcRows<OrphanObject>(sb, "storage_gc_orphans", orphanArgs()),
  ]);
  return { candidates, orphans };
}

// Dzēšana: rindas dzēš datubāzes funkcija, kas katru rindu aizslēdz un pārbauda vēlreiz.
// Ja tā neizdodas, skripts apstājas un objektus neaiztiek. Objekti tiek dzēsti tikai izdzēstajām rindām
// un tiem, uz kuriem neatsaucas neviena rinda. Ja objekta dzēšana neizdodas, nākamā palaišana to atradīs vēlreiz.
async function removeObjects(sb: SupabaseClient, plan: ReturnType<typeof planGc>): Promise<number> {
  let failures = 0;
  for (const { bucket, names } of plan.removals) {
    const { error } = await sb.storage.from(bucket).remove([...names]);
    if (error) {
      failures += 1;
      console.error(`storage-gc ${bucket}`, error.message);
    }
  }
  return failures;
}

async function main(): Promise<void> {
  const sb = client();
  const { candidates, orphans } = APPLY
    ? {
        candidates: await rpcRows<AttachmentCandidate>(sb, "attachments_gc_delete", {}),
        orphans: await rpcRows<OrphanObject>(sb, "storage_gc_orphans", {}),
      }
    : await preview(sb);
  const plan = planGc(candidates, orphans);
  const objectCount = plan.removals.reduce((n, r) => n + r.names.length, 0);

  console.log(`režīms: ${APPLY ? "dzēšana" : "tikai skats"}${MIN_AGE ? `, vecums ${MIN_AGE}` : ""}`);
  console.log(APPLY ? "izdzēstas faila rindas:" : "faila rindas:", countBy(candidates, (c) => c.reason));
  console.log("objekti bez atsauces:", countBy(orphans, (o) => o.bucket));
  console.log(`kopā: ${plan.attachmentIds.length} rindas, ${objectCount} objekti`);
  if (plan.skipped.length) console.log(`neaiztikti svešu spaiņu objekti: ${plan.skipped.length}`);
  if (!APPLY) return;

  const failures = await removeObjects(sb, plan);
  if (failures) {
    console.error(`storage-gc: ${failures} kļūdas`);
    process.exitCode = 1;
    return;
  }
  console.log("objekti izdzēsti");
}

main().catch((err: unknown) => {
  console.error("storage-gc", err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});

// `npm run classroom:sync`: Google Classroom uzdevumu imports visām piesaistītajām grupām (BACKLOG punkts 13, migrācija v22).
// Savienojums: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET no vides (GitHub Action) vai .env.local.
// npm skripts palaiž ar --conditions=react-server, lai lib/classroom moduļu "server-only" ielāde neapstātos.
// Izdrukā tikai grupas ID sākumu un skaitus. Grupu, kursu un cilvēku nosaukumi netiek drukāti.
import { syncAll } from "../lib/classroom/sync";

const ID_PREFIX = 8;

async function main(): Promise<void> {
  const results = await syncAll();
  const failed = results.filter(({ result }) => !result.ok);
  for (const { clubId, result } of results) {
    const id = clubId.slice(0, ID_PREFIX);
    console.log(result.ok ? `grupa ${id}: ${result.count} uzdevumi` : `grupa ${id}: kļūda, ${result.error}`);
  }
  console.log(`kopā: ${results.length} grupas, ${failed.length} ar kļūdu`);
  if (failed.length) process.exitCode = 1;
}

main().catch((err: unknown) => {
  console.error("classroom-sync", err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});

// Palaiž datubāzes failus Supabase mākonī un pieraksta tos public.schema_migrations.
// Secība: supabase/schema.sql, rls.sql, seed.sql, tad supabase/migrations/*.sql alfabētiski.
// Katrs fails savā transakcijā. `npm run db:apply -- --dry-run` tikai parāda plānu.
// `npm run db:apply -- --only <fails.sql> [--only <fails.sql>]` palaiž tikai nosauktos gaidošos failus.
// SUPABASE_DB_URL nāk no .env.local. Vērtība netiek izdrukāta.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { Client } from "pg";

const ROOT = resolve(__dirname, "..");
const SUPABASE_DIR = join(ROOT, "supabase");
const MIGRATIONS_DIR = join(SUPABASE_DIR, "migrations");
const ENV_FILE = join(ROOT, ".env.local");
const ENV_KEY = "SUPABASE_DB_URL";

type SqlFile = { name: string; path: string };

const BASE_FILES: readonly SqlFile[] = [
  { name: "base_schema", path: join(SUPABASE_DIR, "schema.sql") },
  { name: "base_rls", path: join(SUPABASE_DIR, "rls.sql") },
  { name: "base_seed", path: join(SUPABASE_DIR, "seed.sql") },
];

function readEnvValue(file: string, key: string): string {
  if (!existsSync(file)) {
    throw new Error(`Nav faila ${file}`);
  }
  const line = readFileSync(file, "utf8")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l.startsWith(`${key}=`));
  const raw = line?.slice(key.length + 1).trim() ?? "";
  const value = raw.replace(/^(['"])(.*)\1$/, "$2");
  if (!value) {
    throw new Error(`${key} nav iestatīts failā .env.local`);
  }
  return value;
}

function listFiles(): SqlFile[] {
  const migrations = existsSync(MIGRATIONS_DIR)
    ? readdirSync(MIGRATIONS_DIR)
        .filter((f) => f.endsWith(".sql"))
        .sort()
        .map((f) => ({ name: f, path: join(MIGRATIONS_DIR, f) }))
    : [];
  return [...BASE_FILES, ...migrations];
}

function isLocalHost(url: string): boolean {
  const host = new URL(url).hostname;
  return host === "localhost" || host === "127.0.0.1";
}

async function ensureMigrationsTable(client: Client): Promise<void> {
  await client.query(`
    create table if not exists public.schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    );
    alter table public.schema_migrations enable row level security;
    do $$
    begin
      if exists (select 1 from pg_roles where rolname = 'anon') then
        execute 'revoke all on public.schema_migrations from anon, authenticated';
      end if;
    end $$;
  `);
}

async function appliedNames(client: Client): Promise<Set<string>> {
  const res = await client.query<{ name: string }>("select name from public.schema_migrations");
  return new Set(res.rows.map((r) => r.name));
}

// Ja bāzes shēma jau ir, bet nav pierakstīta, palaist to vēlreiz nevar (create table kristu).
async function assertBaseNotOrphaned(client: Client, applied: Set<string>): Promise<void> {
  if (applied.has("base_schema")) return;
  const res = await client.query<{ exists: boolean }>(
    "select to_regclass('public.profiles') is not null as exists",
  );
  if (res.rows[0]?.exists) {
    throw new Error(
      "public.profiles jau eksistē, bet base_schema nav schema_migrations. Pieraksti izpildītos failus ar roku un palaid vēlreiz.",
    );
  }
}

function describePgError(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const pg = err as Error & { position?: string; detail?: string; hint?: string; where?: string };
  return [
    pg.message,
    pg.detail && `DETAIL: ${pg.detail}`,
    pg.hint && `HINT: ${pg.hint}`,
    pg.position && `POSITION: ${pg.position}`,
    pg.where && `WHERE: ${pg.where}`,
  ]
    .filter(Boolean)
    .join("\n  ");
}

async function applyFile(client: Client, file: SqlFile): Promise<void> {
  const sql = readFileSync(file.path, "utf8");
  await client.query("begin");
  try {
    await client.query(sql);
    await client.query("insert into public.schema_migrations (name) values ($1)", [file.name]);
    await client.query("commit");
  } catch (err) {
    await client.query("rollback");
    throw new Error(`${file.name}: ${describePgError(err)}`);
  }
}

// --only var atkārtot. Tukšs saraksts nozīmē visus gaidošos failus.
function onlyNames(argv: readonly string[]): Set<string> {
  const names = argv.flatMap((arg, i) => (arg === "--only" && argv[i + 1] ? [argv[i + 1]] : []));
  return new Set(names);
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const only = onlyNames(process.argv);
  const url = readEnvValue(ENV_FILE, ENV_KEY);
  const client = new Client({
    connectionString: url,
    ssl: isLocalHost(url) ? undefined : { rejectUnauthorized: false },
  });

  await client.connect();
  try {
    if (!dryRun) await ensureMigrationsTable(client);
    const tableExists = (
      await client.query<{ ok: boolean }>("select to_regclass('public.schema_migrations') is not null as ok")
    ).rows[0]?.ok;
    const applied = tableExists ? await appliedNames(client) : new Set<string>();
    await assertBaseNotOrphaned(client, applied);

    const pending = listFiles().filter((f) => !applied.has(f.name) && (only.size === 0 || only.has(f.name)));
    const unknown = [...only].filter((name) => !listFiles().some((f) => f.name === name));
    if (unknown.length > 0) {
      throw new Error(`--only: nav tāda faila: ${unknown.join(", ")}`);
    }
    if (pending.length === 0) {
      console.log("Viss jau ir palaists.");
      return;
    }

    for (const file of pending) {
      if (dryRun) {
        console.log(`[dry-run] palaistu ${file.name}`);
        continue;
      }
      process.stdout.write(`${file.name} ... `);
      await applyFile(client, file);
      console.log("ok");
    }
  } finally {
    await client.end();
  }
}

main().catch((err: unknown) => {
  console.error(`\nKļūda: ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});

// Demo skriptu savienojumi. Vērtības nāk no .env.local un netiek izdrukātas.
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { Client } from "pg";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const ROOT = resolve(__dirname, "..", "..");
const ENV_FILE = join(ROOT, ".env.local");

export const DEMO_EMAIL_DOMAIN = "demo.vaibo.test";
export const DEMO_RAFFLE_TITLE = "Decembra izloze";
export const DEMO_BACKUP_NOTE = "pg_dump demo";

function readEnv(): Map<string, string> {
  if (!existsSync(ENV_FILE)) throw new Error("Nav faila .env.local");
  const entries = readFileSync(ENV_FILE, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#") && line.includes("="))
    .map((line) => {
      const at = line.indexOf("=");
      const value = line.slice(at + 1).trim().replace(/^(['"])(.*)\1$/, "$2");
      return [line.slice(0, at).trim(), value] as const;
    });
  return new Map(entries);
}

function requireKey(env: Map<string, string>, key: string): string {
  const value = env.get(key);
  if (!value) throw new Error(`${key} nav iestatīts failā .env.local`);
  return value;
}

// Viena vērtība no .env.local testiem. Vērtību neizdrukā.
export function envValue(key: string): string {
  return requireKey(readEnv(), key);
}

export async function connectDb(): Promise<Client> {
  const url = requireKey(readEnv(), "SUPABASE_DB_URL");
  const host = new URL(url).hostname;
  const isLocal = host === "localhost" || host === "127.0.0.1";
  const client = new Client({ connectionString: url, ssl: isLocal ? undefined : { rejectUnauthorized: false } });
  await client.connect();
  return client;
}

export function adminClient(): SupabaseClient {
  const env = readEnv();
  return createClient(requireKey(env, "NEXT_PUBLIC_SUPABASE_URL"), requireKey(env, "SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function describeError(err: unknown): string {
  if (!(err instanceof Error)) return String(err);
  const pg = err as Error & { detail?: string; where?: string };
  return [pg.message, pg.detail && `DETAIL: ${pg.detail}`, pg.where && `WHERE: ${pg.where}`].filter(Boolean).join("\n  ");
}

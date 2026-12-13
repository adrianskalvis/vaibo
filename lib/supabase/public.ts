import "server-only";
import { createClient } from "@supabase/supabase-js";
import { serverEnv } from "@/lib/env";
import { perfLogEnabled, timedFetch } from "@/lib/perf/timed-fetch";

// Klients bez sesijas (loma anon). Tikai publiskajiem skatiem, ko redz arī viesis, un tikai kešotiem datiem:
// rezultāts nedrīkst būt atkarīgs no lietotāja, citādi kešs to parādītu citiem.
export function createPublicClient() {
  return createClient(serverEnv.supabaseUrl, serverEnv.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    ...(perfLogEnabled ? { global: { fetch: timedFetch } } : {}),
  });
}

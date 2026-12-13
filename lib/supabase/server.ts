import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { serverEnv } from "@/lib/env";
import { perfLogEnabled, timedFetch } from "@/lib/perf/timed-fetch";

// Klients ar lietotāja sesiju. RLS darbojas kā pārlūkā.
export async function createClient() {
  const cookieStore = await cookies();
  return createServerClient(serverEnv.supabaseUrl, serverEnv.supabaseAnonKey, {
    ...(perfLogEnabled ? { global: { fetch: timedFetch } } : {}),
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(list) {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Server Component nevar rakstīt sīkdatnes. Sesiju atjauno proxy.ts.
        }
      },
    },
  });
}

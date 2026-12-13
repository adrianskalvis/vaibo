"use client";
import { useEffect, useState } from "react";
import type { createBrowserClient } from "@supabase/ssr";
import { afterLoad } from "@/lib/after-load";

export type BrowserClient = ReturnType<typeof createBrowserClient>;

let pending: Promise<BrowserClient> | null = null;

// Pārlūka klients: Realtime čatam un lasīšanai. Raksta tikai caur RLS vai rpc_*.
// Bibliotēka (~60 KB saspiesta) ielādējas tikai pēc pirmā pieprasījuma, ne ar lapas JS (punkts 34).
export function loadBrowserClient(): Promise<BrowserClient> {
  pending ??= import("@supabase/ssr")
    .then(({ createBrowserClient: create }) => create(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!))
    .catch((error: unknown) => {
      // Neizdevusies ielāde (vājš tīkls, jauna versija serverī) netiek atcerēta: nākamais izsaukums mēģina vēlreiz.
      pending = null;
      throw error;
    });
  return pending;
}

// Klients komponentei: null, kamēr lapa ielādējas un bibliotēka ielādējas.
// Realtime un klātbūtne nav pirmā attēlojuma daļa, tāpēc ielāde sākas pēc `load` (lib/after-load.ts).
// Ziņas, kas atnāk pa to laiku, čats paņem ar catchUp no `loadedAt`.
export function useBrowserClient(): BrowserClient | null {
  const [client, setClient] = useState<BrowserClient | null>(null);
  useEffect(() => {
    let live = true;
    const cancel = afterLoad(() => {
      loadBrowserClient()
        .then((sb) => {
          if (live) setClient(sb);
        })
        .catch((error: unknown) => console.error("loadBrowserClient", error));
    });
    return () => {
      live = false;
      cancel();
    };
  }, []);
  return client;
}

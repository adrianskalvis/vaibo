"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { loadBrowserClient, type BrowserClient } from "@/lib/supabase/client";

const IDLE_TIMEOUT_MS = 3000;

const OnlineContext = createContext<ReadonlySet<string>>(new Set());

// Kas ir tiešsaistē visā Vaibo: viens Realtime klātbūtnes kanāls, atslēga ir lietotāja id.
// Viesis kanālam nepievienojas (meId nav), tāpēc saraksts paliek tukšs.
export function OnlinePresence({ meId, children }: { meId: string | null; children: ReactNode }) {
  const [online, setOnline] = useState<ReadonlySet<string>>(new Set());

  // Viesim klients netiek ielādēts vispār.
  const [sb, setSb] = useState<BrowserClient | null>(null);
  useEffect(() => {
    if (!meId) return;
    // Klātbūtne nav lapas saturs: klients ielādējas, kad pārlūks ir brīvs, lai netraucē pirmajam attēlojumam.
    let live = true;
    const load = () =>
      loadBrowserClient()
        .then((client) => {
          if (live) setSb(client);
        })
        .catch((error: unknown) => console.error("OnlinePresence", error));
    // Safari vecākās versijās requestIdleCallback nav, tad gaida IDLE_TIMEOUT_MS.
    const onIdle = (window as Partial<Window>).requestIdleCallback;
    const idle = onIdle ? window.requestIdleCallback(load, { timeout: IDLE_TIMEOUT_MS }) : null;
    const timer = onIdle ? null : window.setTimeout(load, IDLE_TIMEOUT_MS);
    return () => {
      live = false;
      if (idle !== null) window.cancelIdleCallback(idle);
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [meId]);

  useEffect(() => {
    if (!meId || !sb) return;
    const channel = sb.channel("presence:online", { config: { presence: { key: meId } } });
    channel
      .on("presence", { event: "sync" }, () => setOnline(new Set(Object.keys(channel.presenceState()))))
      .subscribe(async (status: string) => {
        if (status === "SUBSCRIBED") await channel.track({ at: Date.now() });
      });
    return () => {
      sb.removeChannel(channel);
    };
  }, [sb, meId]);

  return <OnlineContext.Provider value={online}>{children}</OnlineContext.Provider>;
}

export function useOnline(): ReadonlySet<string> {
  return useContext(OnlineContext);
}

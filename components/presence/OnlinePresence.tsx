"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { loadBrowserClient, type BrowserClient } from "@/lib/supabase/client";
import { afterLoad } from "@/lib/after-load";

const OnlineContext = createContext<ReadonlySet<string>>(new Set());

// Kas ir tiešsaistē visā Vaibo: viens Realtime klātbūtnes kanāls, atslēga ir lietotāja id.
// Viesis kanālam nepievienojas (meId nav), tāpēc saraksts paliek tukšs.
export function OnlinePresence({ meId, children }: { meId: string | null; children: ReactNode }) {
  const [online, setOnline] = useState<ReadonlySet<string>>(new Set());

  // Viesim klients netiek ielādēts vispār.
  const [sb, setSb] = useState<BrowserClient | null>(null);
  useEffect(() => {
    if (!meId) return;
    // Klātbūtne nav lapas saturs: klients ielādējas pēc lapas, lai netraucē pirmajam attēlojumam.
    let live = true;
    const cancel = afterLoad(() => {
      loadBrowserClient()
        .then((client) => {
          if (live) setSb(client);
        })
        .catch((error: unknown) => console.error("OnlinePresence", error));
    });
    return () => {
      live = false;
      cancel();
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

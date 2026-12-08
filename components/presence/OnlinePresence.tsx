"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { getBrowserClient } from "@/lib/supabase/client";

const OnlineContext = createContext<ReadonlySet<string>>(new Set());

// Kas ir tiešsaistē visā Vaibo: viens Realtime klātbūtnes kanāls, atslēga ir lietotāja id.
// Viesis kanālam nepievienojas (meId nav), tāpēc saraksts paliek tukšs.
export function OnlinePresence({ meId, children }: { meId: string | null; children: ReactNode }) {
  const [online, setOnline] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    if (!meId) return;
    const sb = getBrowserClient();
    const channel = sb.channel("presence:online", { config: { presence: { key: meId } } });
    channel
      .on("presence", { event: "sync" }, () => setOnline(new Set(Object.keys(channel.presenceState()))))
      .subscribe(async (status: string) => {
        if (status === "SUBSCRIBED") await channel.track({ at: Date.now() });
      });
    return () => {
      sb.removeChannel(channel);
    };
  }, [meId]);

  return <OnlineContext.Provider value={online}>{children}</OnlineContext.Provider>;
}

export function useOnline(): ReadonlySet<string> {
  return useContext(OnlineContext);
}

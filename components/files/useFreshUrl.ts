"use client";

import { useCallback, useRef, useState, type MouseEvent } from "react";
import { loadBrowserClient } from "@/lib/supabase/client";
import type { Attachment } from "@/lib/files/attachment";
import { ATTACHMENT_BUCKET } from "@/lib/files/inspect";
import { SIGNED_TTL_S, isStale } from "@/lib/files/signed-url";

// Faila saite, kas atjaunojas, kad 15 minūšu paraksts noveco (čats var būt atvērts visu vakaru).
// Jauno saiti izsniedz pārlūka klients, tāpēc Storage politika pārbauda tiesības vēlreiz.
export function useFreshUrl(a: Pick<Attachment, "path" | "url">) {
  // Jaunā saite der tikai tam pašam failam. Cits ceļš vai jaunāka servera saite to aizstāj.
  const [renewed, setRenewed] = useState<{ path: string; base: string | null; url: string } | null>(null);
  const url = renewed && renewed.path === a.path && renewed.base === a.url ? renewed.url : a.url;
  const pending = useRef<Promise<string | null> | null>(null);

  const refresh = useCallback((): Promise<string | null> => {
    if (pending.current) return pending.current;
    const sign = async (): Promise<string | null> => {
      const { data, error } = await (await loadBrowserClient())
        .storage.from(ATTACHMENT_BUCKET)
        .createSignedUrl(a.path, SIGNED_TTL_S);
      if (error) console.error("useFreshUrl", error.message);
      const next = data?.signedUrl ?? null;
      if (next) setRenewed({ path: a.path, base: a.url, url: next });
      return next;
    };
    const run = sign().finally(() => {
      pending.current = null;
    });
    pending.current = run;
    return run;
  }, [a.path, a.url]);

  const fresh = useCallback(
    async (): Promise<string | null> => (isStale(url, Date.now()) ? refresh() : url),
    [url, refresh],
  );

  // Saitei, kuras paraksts novecojis: klikšķis vispirms dabū jaunu saiti un tad to atver.
  // Jauna cilne tiek atvērta uzreiz klikšķī (citādi pārlūks to bloķē), adresi tai iedod pēc parakstīšanas.
  const guardClick = useCallback(
    (build: (fresh: string) => string, newTab: boolean) => (e: MouseEvent<HTMLAnchorElement>) => {
      if (!isStale(url, Date.now())) return;
      e.preventDefault();
      const tab = newTab ? window.open("about:blank", "_blank") : null;
      if (tab) tab.opener = null;
      void refresh().then((next) => {
        if (!next) {
          tab?.close();
          return;
        }
        if (tab) tab.location.href = build(next);
        // Pārlūks bloķēja jaunu cilni: čatu neaizver. Saitei jau ir jauns paraksts, otrs klikšķis to atver.
        else if (!newTab) window.location.assign(build(next));
      });
    },
    [url, refresh],
  );

  return { url, fresh, refresh, guardClick };
}

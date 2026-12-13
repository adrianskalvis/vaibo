"use client";

import { useEffect, useState } from "react";

export type FileLoad<T> = { state: "loading" } | { state: "error" } | { state: "ready"; value: T };

// Ielādē failu no parakstītās saites (Supabase Storage atļauj CORS, CSP connect-src to atļauj).
// `read` pārvērš atbildi vajadzīgajā formā: teksts kodam un Markdown, baiti PDF. Tam jābūt stabilam (modulī).
export function useFileContent<T>(url: string, read: (res: Response) => Promise<T>): FileLoad<T> {
  const [load, setLoad] = useState<{ url: string; result: FileLoad<T> } | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    fetch(url, { signal: ctrl.signal, referrerPolicy: "no-referrer" })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const value = await read(res);
        setLoad({ url, result: { state: "ready", value } });
      })
      .catch((err: unknown) => {
        if (ctrl.signal.aborted) return;
        console.error("useFileContent", err instanceof Error ? err.message : err);
        setLoad({ url, result: { state: "error" } });
      });
    return () => ctrl.abort();
  }, [url, read]);

  return load?.url === url ? load.result : { state: "loading" };
}

export const readText = (res: Response): Promise<string> => res.text();
export const readBytes = async (res: Response): Promise<Uint8Array> => new Uint8Array(await res.arrayBuffer());

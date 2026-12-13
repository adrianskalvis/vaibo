"use client";

// SQL datubāzes mākoņa kopija ielogotam lietotājam (BACKLOG 32). Atverot SQL, `prepare` salīdzina šī pārlūka
// datubāzi ar mākoni. Pēc katras saglabāšanas `remember` augšupielādē jaunāko momentuzņēmumu ar 3 s aizturi.
import { useCallback, useEffect, useRef } from "react";
import { loadBrowserClient } from "@/lib/supabase/client";
import { deleteSqlSnapshot, loadSqlSnapshot, saveSqlSnapshot } from "@/lib/compilo/sql-store";
import {
  deleteRemoteSnapshot,
  downloadSnapshot,
  fetchRemoteEtag,
  loadCloudState,
  planCloudSync,
  saveCloudState,
  SQL_CLOUD_MAX_BYTES,
  uploadSnapshot,
} from "@/lib/compilo/sql-cloud";

const UPLOAD_DELAY_MS = 3000;
const OFFLINE_TEXT = "Mākonis nav pieejams. Datubāze saglabāta tikai šajā pārlūkā.";

export function useSqlCloud(owner: string, enabled: boolean, onStatus: (text: string) => void) {
  // Katrs jauns momentuzņēmums palielina versiju. Augšupielāde notīra "dirty" tikai, ja pa to laiku nav jaunāka.
  const version = useRef(0);
  const latest = useRef<Blob | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const upload = useCallback(async () => {
    timer.current = null;
    const snapshot = latest.current;
    if (!snapshot) return;
    if (snapshot.size > SQL_CLOUD_MAX_BYTES) return onStatus("Datubāze ir lielāka par 20 MB. Tā paliek tikai šajā pārlūkā.");
    const sent = version.current;
    try {
      const etag = await uploadSnapshot(await loadBrowserClient(), owner, snapshot);
      saveCloudState(owner, { dirty: version.current !== sent, etag });
    } catch (error) {
      console.error("compilo sql upload", error);
      onStatus(OFFLINE_TEXT);
    }
  }, [onStatus, owner]);

  const schedule = useCallback(
    (snapshot: Blob, delay: number) => {
      latest.current = snapshot;
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void upload(), delay);
    },
    [upload],
  );

  const remember = useCallback(
    (snapshot: Blob) => {
      if (!enabled) return;
      version.current += 1;
      saveCloudState(owner, { ...loadCloudState(owner), dirty: true });
      schedule(snapshot, UPLOAD_DELAY_MS);
    },
    [enabled, owner, schedule],
  );

  // Pirms pirmās SQL palaišanas. Kļūda netiek izmesta: tad strādā ar šī pārlūka datubāzi.
  const prepare = useCallback(async () => {
    if (!enabled) return;
    try {
      const sb = await loadBrowserClient();
      const local = await loadSqlSnapshot(owner).catch(() => null);
      const state = loadCloudState(owner);
      const remoteEtag = await fetchRemoteEtag(sb, owner);
      const plan = planCloudSync({ hasLocal: local !== null, state, remoteEtag });
      if (plan === "upload" && local) schedule(local, 0);
      if (plan === "clear-local") {
        await deleteSqlSnapshot(owner);
        saveCloudState(owner, { dirty: false, etag: null });
        onStatus("Datubāze atiestatīta citā pārlūkā.");
      }
      if (plan === "download") {
        onStatus("Ielādē datubāzi no mākoņa...");
        await saveSqlSnapshot(owner, await downloadSnapshot(sb, owner));
        saveCloudState(owner, { dirty: false, etag: remoteEtag });
        onStatus("Datubāze ielādēta no mākoņa.");
      }
    } catch (error) {
      console.error("compilo sql cloud", error);
      onStatus(OFFLINE_TEXT);
    }
  }, [enabled, onStatus, owner, schedule]);

  // "Atiestatīt datubāzi" izdzēš arī mākoņa kopiju.
  const reset = useCallback(async () => {
    if (!enabled) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    latest.current = null;
    version.current += 1;
    try {
      await deleteRemoteSnapshot(await loadBrowserClient(), owner);
      saveCloudState(owner, { dirty: false, etag: null });
    } catch (error) {
      console.error("compilo sql cloud reset", error);
      onStatus(OFFLINE_TEXT);
    }
  }, [enabled, onStatus, owner]);

  useEffect(
    () => () => {
      // Aizverot lapu, neaugšupielādētās izmaiņas paliek "dirty" un aiziet nākamreiz.
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return { prepare, remember, reset };
}

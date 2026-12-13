"use client";

// SQL datubāzes mākoņa kopija ielogotam lietotājam (BACKLOG 32). Atverot datubāzi, `prepare` salīdzina šī pārlūka
// datubāzi ar mākoni. Pēc katras saglabāšanas `remember` augšupielādē jaunāko momentuzņēmumu ar 3 s aizturi.
// Katrai datubāzei (vieta main, db2, db3) ir savs fails un savs stāvoklis.
import { useCallback, useEffect, useRef } from "react";
import { loadBrowserClient } from "@/lib/supabase/client";
import { deleteSqlSnapshot, loadSqlSnapshot, saveSqlSnapshot } from "@/lib/compilo/sql-store";
import { slotKey, type SqlSlot } from "@/lib/compilo/sql-databases";
import {
  deleteRemoteSnapshot,
  downloadSnapshot,
  fetchRemoteEtag,
  listRemoteFiles,
  loadCloudState,
  planCloudSync,
  saveCloudState,
  SQL_CLOUD_MAX_BYTES,
  uploadSnapshot,
} from "@/lib/compilo/sql-cloud";

const UPLOAD_DELAY_MS = 3000;
const OFFLINE_TEXT = "Mākonis nav pieejams. Datubāze saglabāta tikai šajā pārlūkā.";

type Pending = { snapshot: Blob; slot: SqlSlot };

export function useSqlCloud(owner: string, enabled: boolean, onStatus: (text: string) => void) {
  // Katrs jauns momentuzņēmums palielina versiju. Augšupielāde notīra "dirty" tikai, ja pa to laiku nav jaunāka.
  const version = useRef(0);
  const latest = useRef<Pending | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const upload = useCallback(async () => {
    timer.current = null;
    const pending = latest.current;
    latest.current = null;
    if (!pending) return;
    const { snapshot, slot } = pending;
    if (snapshot.size > SQL_CLOUD_MAX_BYTES) return onStatus("Datubāze ir lielāka par 20 MB. Tā paliek tikai šajā pārlūkā.");
    const sent = version.current;
    try {
      const etag = await uploadSnapshot(await loadBrowserClient(), owner, snapshot, slot);
      saveCloudState(slotKey(owner, slot), { dirty: version.current !== sent, etag });
    } catch (error) {
      console.error("compilo sql upload", error);
      onStatus(OFFLINE_TEXT);
    }
  }, [onStatus, owner]);

  const schedule = useCallback(
    (snapshot: Blob, slot: SqlSlot, delay: number) => {
      // Citas datubāzes neaugšupielādētās izmaiņas aiziet uzreiz, lai pārslēgšanās tās nepazaudē.
      if (latest.current && latest.current.slot !== slot) void upload();
      latest.current = { snapshot, slot };
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void upload(), delay);
    },
    [upload],
  );

  const remember = useCallback(
    (snapshot: Blob, slot: SqlSlot) => {
      if (!enabled) return;
      version.current += 1;
      const key = slotKey(owner, slot);
      saveCloudState(key, { ...loadCloudState(key), dirty: true });
      schedule(snapshot, slot, UPLOAD_DELAY_MS);
    },
    [enabled, owner, schedule],
  );

  // Pirms pirmās palaišanas katrā datubāzē. Kļūda netiek izmesta: tad strādā ar šī pārlūka datubāzi.
  const prepare = useCallback(
    async (slot: SqlSlot) => {
      if (!enabled) return;
      const key = slotKey(owner, slot);
      try {
        const sb = await loadBrowserClient();
        const local = await loadSqlSnapshot(key).catch(() => null);
        const state = loadCloudState(key);
        const remoteEtag = await fetchRemoteEtag(sb, owner, slot);
        const plan = planCloudSync({ hasLocal: local !== null, state, remoteEtag });
        if (plan === "upload" && local) schedule(local, slot, 0);
        if (plan === "clear-local") {
          await deleteSqlSnapshot(key);
          saveCloudState(key, { dirty: false, etag: null });
          onStatus("Datubāze atiestatīta citā pārlūkā.");
        }
        if (plan === "download") {
          onStatus("Ielādē datubāzi no mākoņa...");
          await saveSqlSnapshot(key, await downloadSnapshot(sb, owner, slot));
          saveCloudState(key, { dirty: false, etag: remoteEtag });
          onStatus("Datubāze ielādēta no mākoņa.");
        }
      } catch (error) {
        console.error("compilo sql cloud", error);
        onStatus(OFFLINE_TEXT);
      }
    },
    [enabled, onStatus, owner, schedule],
  );

  // Mākoņa failu nosaukumi, lai citā datorā sarakstā parādās arī datubāzes 2 un 3. Kļūdas gadījumā tukšs saraksts.
  const remoteFiles = useCallback(async (): Promise<string[]> => {
    if (!enabled) return [];
    try {
      return await listRemoteFiles(await loadBrowserClient(), owner);
    } catch (error) {
      console.error("compilo sql cloud list", error);
      return [];
    }
  }, [enabled, owner]);

  // "Atiestatīt datubāzi" un "Dzēst datubāzi" izdzēš arī mākoņa kopiju.
  const reset = useCallback(
    async (slot: SqlSlot) => {
      if (!enabled) return;
      if (latest.current?.slot === slot) {
        if (timer.current) clearTimeout(timer.current);
        timer.current = null;
        latest.current = null;
      }
      version.current += 1;
      const key = slotKey(owner, slot);
      try {
        await deleteRemoteSnapshot(await loadBrowserClient(), owner, slot);
        saveCloudState(key, { dirty: false, etag: null });
      } catch (error) {
        console.error("compilo sql cloud reset", error);
        onStatus(OFFLINE_TEXT);
      }
    },
    [enabled, onStatus, owner],
  );

  useEffect(
    () => () => {
      // Aizverot lapu, neaugšupielādētās izmaiņas paliek "dirty" un aiziet nākamreiz.
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return { prepare, remember, reset, remoteFiles };
}

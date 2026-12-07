"use client";

// Nesen lietotās emoji: pārlūka localStorage, katram lietotājam savā ierīcē. Serverī tukšs saraksts.
import { useSyncExternalStore } from "react";

const KEY = "vaibo:emoji-recent";
const MAX_RECENT = 24;
const EMPTY: readonly string[] = [];
const listeners = new Set<() => void>();
let snapshot: readonly string[] | null = null;

function read(): readonly string[] {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === "string").slice(0, MAX_RECENT) : EMPTY;
  } catch {
    return EMPTY;
  }
}

function getSnapshot(): readonly string[] {
  snapshot ??= read();
  return snapshot;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    snapshot = read();
    cb();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}

export function rememberEmoji(emoji: string) {
  const next = [emoji, ...getSnapshot().filter((x) => x !== emoji)].slice(0, MAX_RECENT);
  snapshot = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Privātajā režīmā krātuve var būt slēgta. Saraksts tad dzīvo tikai šajā cilnē.
  }
  listeners.forEach((cb) => cb());
}

export function useRecentEmoji(): readonly string[] {
  return useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);
}

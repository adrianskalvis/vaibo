"use client";
// Jaunā profila bilde uzreiz visur (BACKLOG punkts 6): čatā, biedru sarakstā, forumā un profilā bez pārlādes.
// Komponentēm avatāra adrese nāk no servera datiem. Pēc maiņas šis veikals to aizstāj šajā cilnē
// un, caur BroadcastChannel, citās tā paša pārlūka cilnēs.
import { useSyncExternalStore } from "react";

const CHANNEL = "vaibo-avatar";
type Override = { src: string | null };

let overrides: ReadonlyMap<string, Override> = new Map();
const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;

function apply(userId: string, src: string | null) {
  overrides = new Map(overrides).set(userId, { src });
  listeners.forEach((l) => l());
}

function openChannel() {
  if (channel || typeof BroadcastChannel === "undefined") return;
  channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (e: MessageEvent<{ userId?: unknown; src?: unknown }>) => {
    const { userId, src } = e.data ?? {};
    if (typeof userId === "string" && (typeof src === "string" || src === null)) apply(userId, src);
  };
}

function subscribe(listener: () => void) {
  openChannel();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setAvatarOverride(userId: string, src: string | null) {
  openChannel();
  apply(userId, src);
  channel?.postMessage({ userId, src });
}

// undefined: nav mainīts, rādi servera adresi.
export function useAvatarOverride(userId: string | undefined): Override | undefined {
  return useSyncExternalStore(
    subscribe,
    () => (userId ? overrides.get(userId) : undefined),
    () => undefined,
  );
}

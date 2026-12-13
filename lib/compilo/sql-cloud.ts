// Compilo SQL datubāzes mākoņa kopija (BACKLOG 32, migrācija v38). Viens fails <lietotāja id>/main.tar.gz
// spainī compilo-sql. Pārlūks atceras, kuru mākoņa versiju (eTag) tas pēdējo redzēja un vai tam ir jaunākas izmaiņas.
import type { BrowserClient } from "@/lib/supabase/client";

export const SQL_CLOUD_BUCKET = "compilo-sql";
export const SQL_CLOUD_FILE = "main.tar.gz";
export const SQL_CLOUD_MAX_BYTES = 20 * 1024 * 1024;
const STATE_KEY = "compilo:sql:cloud:";

export type CloudState = { dirty: boolean; etag: string | null };
export type CloudPlan = "download" | "upload" | "clear-local" | "none";

type PlanInput = { hasLocal: boolean; state: CloudState; remoteEtag: string | null };

// Ko darīt, atverot SQL. Neaugšupielādētas izmaiņas šajā pārlūkā uzvar. Ja mākonī ir cita versija, tā ir jaunāka.
// Ja mākonī faila vairs nav, bet šis pārlūks to bija redzējis, datubāze atiestatīta citā datorā.
export function planCloudSync({ hasLocal, state, remoteEtag }: PlanInput): CloudPlan {
  if (hasLocal && state.dirty) return "upload";
  if (remoteEtag === null) {
    if (!hasLocal) return "none";
    return state.etag === null ? "upload" : "clear-local";
  }
  if (hasLocal && state.etag === remoteEtag) return "none";
  return "download";
}

export function cloudPath(userId: string): string {
  return `${userId}/${SQL_CLOUD_FILE}`;
}

export function loadCloudState(owner: string): CloudState {
  try {
    const raw = JSON.parse(localStorage.getItem(STATE_KEY + owner) ?? "null") as Partial<CloudState> | null;
    return { dirty: raw?.dirty === true, etag: typeof raw?.etag === "string" ? raw.etag : null };
  } catch {
    return { dirty: false, etag: null };
  }
}

export function saveCloudState(owner: string, state: CloudState): void {
  try {
    localStorage.setItem(STATE_KEY + owner, JSON.stringify(state));
  } catch {
    // Privātā režīmā stāvoklis netiek glabāts. Nākamreiz datubāze ielādējas no mākoņa.
  }
}

// eTag no mākoņa vai null, ja faila nav. Kļūda tiek izmesta, lai neizdzēstu vietējo datubāzi tīkla kļūmes dēļ.
export async function fetchRemoteEtag(sb: BrowserClient, userId: string): Promise<string | null> {
  const { data, error } = await sb.storage.from(SQL_CLOUD_BUCKET).list(userId, { search: SQL_CLOUD_FILE, limit: 1 });
  if (error) throw error;
  const file = (data as Array<{ name: string; updated_at?: string; metadata: unknown }>).find((o) => o.name === SQL_CLOUD_FILE);
  if (!file) return null;
  const etag = (file.metadata as { eTag?: unknown } | null)?.eTag;
  return typeof etag === "string" ? etag : file.updated_at ?? "";
}

export async function uploadSnapshot(sb: BrowserClient, userId: string, snapshot: Blob): Promise<string | null> {
  const { error } = await sb.storage
    .from(SQL_CLOUD_BUCKET)
    // PGlite dod tipu application/x-gzip. Spainis pieņem tikai application/gzip, un multipart ņem Blob tipu.
    .upload(cloudPath(userId), new Blob([snapshot], { type: "application/gzip" }), { upsert: true, contentType: "application/gzip", cacheControl: "0" });
  if (error) throw error;
  return fetchRemoteEtag(sb, userId);
}

export async function downloadSnapshot(sb: BrowserClient, userId: string): Promise<Blob> {
  const { data, error } = await sb.storage.from(SQL_CLOUD_BUCKET).download(cloudPath(userId));
  if (error) throw error;
  return data;
}

export async function deleteRemoteSnapshot(sb: BrowserClient, userId: string): Promise<void> {
  const { error } = await sb.storage.from(SQL_CLOUD_BUCKET).remove([cloudPath(userId)]);
  if (error) throw error;
}

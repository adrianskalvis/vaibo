// Publiska GitHub repozitorija lasīšana serverī (BACKLOG punkts 28). Tikai lasīšana, bez lietotāja atslēgām.
// - Adreses ir fiksētas: api.github.com (repozitorijs un koks) un raw.githubusercontent.com (faila teksts).
// - Kešs 10 minūtes: viens repozitorijs GitHub API prasa ne biežāk kā 2 reizes 10 minūtēs.
// - Bez atslēgas GitHub atļauj 60 pieprasījumus stundā no servera IP. GITHUB_API_TOKEN (nav obligāts) to paceļ līdz 5000.
import "server-only";
import { unstable_cache } from "next/cache";
import { MOCK_BRANCH, MOCK_FILES, MOCK_OWNER, MOCK_REPO, MOCK_TREE } from "./fixtures";
import type { RepoRef, TreeEntry } from "./parse";

export const REVALIDATE_S = 600;
const TIMEOUT_MS = 8_000;
// Lielāku failu nerāda: to atver GitHub. 300 KB ir apmēram 8000 koda rindu.
export const MAX_FILE_BYTES = 300_000;
// Koks ar vairāk failiem tiek apgriezts.
export const MAX_TREE_ENTRIES = 3_000;

export type RepoError = "missing" | "rate" | "unavailable";
export type FileError = "too_big" | "binary" | "missing" | "unavailable";

export interface RepoSnapshot {
  branch: string;
  entries: TreeEntry[];
  truncated: boolean;
}

const isMock = (ref: RepoRef): boolean =>
  process.env.GITHUB_MOCK === "1" && process.env.NODE_ENV !== "production" && ref.owner === MOCK_OWNER;

function headers(accept: string): HeadersInit {
  const token = process.env.GITHUB_API_TOKEN;
  return {
    Accept: accept,
    "User-Agent": "vaibo",
    "X-GitHub-Api-Version": "2022-11-28",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

const encodePath = (path: string): string => path.split("/").map(encodeURIComponent).join("/");

async function getJson(url: string): Promise<{ status: number; body: unknown }> {
  // Bez Next fetch keša: lielam repozitorijam koks ir līdz 7 MB, un Next datu kešs ieraksti virs 2 MB nesaglabā.
  // Kešo jau apgriezto rezultātu (`cachedRepo`).
  const res = await fetch(url, { headers: headers("application/vnd.github+json"), signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store" });
  return { status: res.status, body: res.ok ? await res.json() : null };
}

function statusError(status: number): RepoError {
  if (status === 404 || status === 451) return "missing";
  if (status === 403 || status === 429) return "rate";
  return "unavailable";
}

type RepoResult = { ok: true; repo: RepoSnapshot } | { ok: false; error: RepoError };

// Pārejoša kļūda (limits, GitHub nestrādā) tiek izmesta, lai tā nepaliek kešā 10 minūtes.
class TransientRepoError extends Error {
  constructor(readonly code: Exclude<RepoError, "missing">) {
    super(code);
  }
}

function failOrThrow(status: number): RepoResult {
  const error = statusError(status);
  if (error !== "missing") throw new TransientRepoError(error);
  return { ok: false, error };
}

async function fetchRepo(owner: string, repo: string): Promise<RepoResult> {
  const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  const meta = await getJson(base);
  if (meta.status !== 200) return failOrThrow(meta.status);
  const info = meta.body as { private?: boolean; default_branch?: string };
  // Privātu repozitoriju bez atslēgas GitHub neatdod. Ar atslēgu to tik un tā nerāda.
  if (info.private || typeof info.default_branch !== "string") return { ok: false, error: "missing" };
  const tree = await getJson(`${base}/git/trees/${encodeURIComponent(info.default_branch)}?recursive=1`);
  // Tukšs repozitorijs (bez commit) atgriež 409.
  if (tree.status === 409) return { ok: true, repo: { branch: info.default_branch, entries: [], truncated: false } };
  if (tree.status !== 200) return failOrThrow(tree.status);
  const body = tree.body as { tree?: Array<{ path?: unknown; type?: unknown; size?: unknown }>; truncated?: boolean };
  const entries = (body.tree ?? [])
    .filter((e): e is { path: string; type: "blob" | "tree"; size?: unknown } => typeof e.path === "string" && (e.type === "blob" || e.type === "tree"))
    .map((e) => ({ path: e.path, type: e.type, size: typeof e.size === "number" ? e.size : null }));
  return {
    ok: true,
    repo: {
      branch: info.default_branch,
      entries: entries.slice(0, MAX_TREE_ENTRIES),
      truncated: Boolean(body.truncated) || entries.length > MAX_TREE_ENTRIES,
    },
  };
}

// Apgriezts koks (līdz 3000 ierakstiem) kešā 10 minūtes, atslēga ir īpašnieks un repozitorijs.
const cachedRepo = unstable_cache(fetchRepo, ["github-repo-v1"], { revalidate: REVALIDATE_S });

export async function getRepo(ref: RepoRef): Promise<RepoResult> {
  if (isMock(ref)) {
    if (ref.repo !== MOCK_REPO) return { ok: false, error: "missing" };
    return { ok: true, repo: { branch: MOCK_BRANCH, entries: [...MOCK_TREE], truncated: false } };
  }
  try {
    return await cachedRepo(ref.owner, ref.repo);
  } catch (e) {
    if (e instanceof TransientRepoError) return { ok: false, error: e.code };
    console.error("github getRepo", ref.owner, ref.repo, e instanceof Error ? e.message : "kļūda");
    return { ok: false, error: "unavailable" };
  }
}

// Faila teksts no raw.githubusercontent.com (tas neskaitās GitHub API limitā).
export async function getFileText(
  ref: RepoRef,
  branch: string,
  entry: TreeEntry,
): Promise<{ ok: true; text: string } | { ok: false; error: FileError }> {
  if (entry.size !== null && entry.size > MAX_FILE_BYTES) return { ok: false, error: "too_big" };
  let text: string;
  if (isMock(ref)) {
    const found = MOCK_FILES[entry.path];
    if (found === undefined) return { ok: false, error: "missing" };
    text = found;
  } else {
    try {
      const url = `https://raw.githubusercontent.com/${encodeURIComponent(ref.owner)}/${encodeURIComponent(ref.repo)}/${encodeURIComponent(branch)}/${encodePath(entry.path)}`;
      const res = await fetch(url, { headers: { "User-Agent": "vaibo" }, signal: AbortSignal.timeout(TIMEOUT_MS), next: { revalidate: REVALIDATE_S } });
      if (res.status === 404) return { ok: false, error: "missing" };
      if (!res.ok) return { ok: false, error: "unavailable" };
      const buf = await res.arrayBuffer();
      if (buf.byteLength > MAX_FILE_BYTES) return { ok: false, error: "too_big" };
      text = new TextDecoder("utf-8").decode(buf);
    } catch (e) {
      console.error("github getFileText", ref.owner, ref.repo, e instanceof Error ? e.message : "kļūda");
      return { ok: false, error: "unavailable" };
    }
  }
  // NUL baits nozīmē attēlu, arhīvu vai citu bināru failu.
  if (text.includes("\u0000")) return { ok: false, error: "binary" };
  return { ok: true, text };
}

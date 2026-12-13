// Publiska GitHub repozitorija nolasīšana projekta cilnei "Kods" (BACKLOG punkts 28).
// Tīras funkcijas bez tīkla: der serverim, pārlūkam un node:test.

export interface RepoRef {
  owner: string;
  repo: string;
}

export interface TreeEntry {
  path: string;
  type: "blob" | "tree";
  size: number | null;
}

export interface TreeNode {
  name: string;
  path: string;
  type: "blob" | "tree";
  size: number | null;
  children: TreeNode[];
}

// GitHub lietotājvārds: līdz 39 zīmēm, burti, cipari un domuzīme. Repozitorijs: līdz 100 zīmēm.
const REPO_URL = /^https:\/\/github\.com\/([A-Za-z0-9][A-Za-z0-9-]{0,38})\/([A-Za-z0-9._-]{1,100}?)(?:\.git)?\/?$/;

export function parseRepoUrl(url: string): RepoRef | null {
  const m = REPO_URL.exec(url.trim());
  if (!m) return null;
  const [, owner, repo] = m;
  if (repo === "." || repo === "..") return null;
  return { owner, repo };
}

// Ceļš repozitorijā no adreses (?fails=). Bez "..", bez sākuma "/", bez vadības zīmēm, līdz 400 zīmēm.
const MAX_PATH = 400;
const CONTROL = /[\u0000-\u001f\u007f\\]/;

export function safeRepoPath(path: string | null | undefined): string | null {
  if (!path || path.length > MAX_PATH || CONTROL.test(path) || path.startsWith("/")) return null;
  const parts = path.split("/");
  if (parts.some((p) => p === "" || p === "." || p === "..")) return null;
  return path;
}

// Koks no GitHub "git/trees?recursive=1": mapes pirms failiem, abi pēc alfabēta.
export function buildTree(entries: readonly TreeEntry[]): TreeNode[] {
  const root: TreeNode = { name: "", path: "", type: "tree", size: null, children: [] };
  const dirs = new Map<string, TreeNode>([["", root]]);
  const ensureDir = (path: string): TreeNode => {
    const found = dirs.get(path);
    if (found) return found;
    const cut = path.lastIndexOf("/");
    const parent = ensureDir(cut < 0 ? "" : path.slice(0, cut));
    const node: TreeNode = { name: path.slice(cut + 1), path, type: "tree", size: null, children: [] };
    parent.children.push(node);
    dirs.set(path, node);
    return node;
  };
  for (const e of entries) {
    if (e.type === "tree") {
      ensureDir(e.path);
      continue;
    }
    const cut = e.path.lastIndexOf("/");
    const parent = ensureDir(cut < 0 ? "" : e.path.slice(0, cut));
    parent.children.push({ name: e.path.slice(cut + 1), path: e.path, type: "blob", size: e.size, children: [] });
  }
  return sortNodes(root.children);
}

function sortNodes(nodes: TreeNode[]): TreeNode[] {
  return [...nodes]
    .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name, "en") : a.type === "tree" ? -1 : 1))
    .map((n) => (n.type === "tree" ? { ...n, children: sortNodes(n.children) } : n));
}

// README saknē: README.md, readme.md, README, README.markdown.
export function findReadme(entries: readonly TreeEntry[]): string | null {
  const hit = entries.find((e) => e.type === "blob" && !e.path.includes("/") && /^readme(\.md|\.markdown)?$/i.test(e.path));
  return hit?.path ?? null;
}

// Mapes, kurās atrodas fails, lai kokā tās būtu atvērtas.
export function ancestorsOf(path: string): string[] {
  const parts = path.split("/");
  return parts.slice(0, -1).map((_, i) => parts.slice(0, i + 1).join("/"));
}

// Izceltais HTML (highlight.js) pa rindām. Span, kas iet pāri rindas beigām, aizver rindas beigās
// un atver nākamajā, lai katra rinda ir pilnīgs HTML. Ievade ir tikai hljs <span class="hljs-*"> un teksts.
const TAG = /<span class="[\w -]+">|<\/span>/g;

export function splitHighlightedLines(html: string): string[] {
  const lines: string[] = [];
  const open: string[] = [];
  let current = "";
  let last = 0;
  const pushText = (text: string) => {
    text.split("\n").forEach((piece, i) => {
      if (i > 0) {
        lines.push(current + "</span>".repeat(open.length));
        current = open.join("");
      }
      current += piece;
    });
  };
  for (const m of html.matchAll(TAG)) {
    pushText(html.slice(last, m.index));
    if (m[0] === "</span>") open.pop();
    else open.push(m[0]);
    current += m[0];
    last = m.index + m[0].length;
  }
  pushText(html.slice(last));
  lines.push(current + "</span>".repeat(open.length));
  return lines;
}

// Parasts teksts kā HTML (kad valoda nav zināma vai fails par garu iekrāsošanai).
export function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

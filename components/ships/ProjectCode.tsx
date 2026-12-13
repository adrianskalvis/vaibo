import type { ReactNode } from "react";
import { ArrowSquareOut, Files } from "@phosphor-icons/react/dist/ssr";
import { MarkdownView } from "@/components/files/viewers/MarkdownView";
import { CodeLines } from "@/components/ships/CodeLines";
import { RepoTree } from "@/components/ships/RepoTree";
import { getFileText, getRepo, MAX_FILE_BYTES, type FileError, type RepoError } from "@/lib/github/client";
import { ancestorsOf, buildTree, findReadme, type RepoRef } from "@/lib/github/parse";
import { extensionOf } from "@/lib/files/inspect";
import { languageFor } from "@/lib/files/preview";

const REPO_ERROR: Record<RepoError, string> = {
  missing: "Repozitorijs nav atrasts vai ir privāts. Kodu var parādīt tikai no publiska GitHub repozitorija.",
  rate: "GitHub šobrīd atsaka pieprasījumus no Vaibo. Pamēģini pēc dažām minūtēm.",
  unavailable: "GitHub neatbildēja. Pamēģini pēc brīža vēlreiz.",
};

const FILE_ERROR: Record<FileError, string> = {
  too_big: `Fails ir lielāks par ${Math.round(MAX_FILE_BYTES / 1000)} KB. Atver to GitHub.`,
  binary: "Šis ir attēls vai cits fails, ko te parādīt nevar. Atver to GitHub.",
  missing: "Šāda faila repozitorijā nav.",
  unavailable: "Fails neielādējās no GitHub. Pamēģini pēc brīža vēlreiz.",
};

export function CodeNotice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-[20px] bg-surface p-5 text-muted">
      {children}
    </p>
  );
}

// Cilne "Kods" (punkts 28): failu koks pa kreisi, fails vai README pa labi. Telefonā koks ir atverams saraksts virs faila.
export async function ProjectCode({ repoRef, path, base }: { repoRef: RepoRef; path: string | null; base: string }) {
  const res = await getRepo(repoRef);
  if (!res.ok) return <CodeNotice>{REPO_ERROR[res.error]}</CodeNotice>;
  const { repo } = res;
  if (repo.entries.length === 0) return <CodeNotice>Repozitorijā vēl nav neviena faila.</CodeNotice>;

  const current = path ?? findReadme(repo.entries);
  const entry = current ? repo.entries.find((e) => e.type === "blob" && e.path === current) : undefined;
  const tree = buildTree(repo.entries);
  const open = new Set(current ? ancestorsOf(current) : []);
  const fileCount = repo.entries.filter((e) => e.type === "blob").length;
  const github = `https://github.com/${repoRef.owner}/${repoRef.repo}`;
  const blobUrl = current ? `${github}/blob/${encodeURIComponent(repo.branch)}/${current.split("/").map(encodeURIComponent).join("/")}` : github;

  const treeBlock = (
    <>
      <RepoTree nodes={tree} base={base} current={current} open={open} />
      {repo.truncated && <p className="mt-2 px-2 text-xs text-muted">Repozitorijs ir liels, te redzama tikai daļa failu.</p>}
    </>
  );

  return (
    <div className="grid gap-4 md:grid-cols-[260px_minmax(0,1fr)]">
      <nav aria-label="Faili" className="hidden md:block">
        <p className="mb-2 px-2 text-xs font-semibold text-muted">Faili ({fileCount})</p>
        <div className="thin-scroll max-h-[75dvh] overflow-y-auto">{treeBlock}</div>
      </nav>
      <details className="rounded-[12px] bg-surface md:hidden" open={!current}>
        <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-4 font-semibold">
          <Files size={18} weight="fill" aria-hidden />
          Faili ({fileCount})
        </summary>
        <nav aria-label="Faili telefonā" className="px-2 pb-2">
          {treeBlock}
        </nav>
      </details>
      <section aria-label={current ?? "Fails"} className="min-w-0">
        {!current ? (
          <CodeNotice>Repozitorijā nav README. Izvēlies failu sarakstā.</CodeNotice>
        ) : (
          <>
            <div className="mb-2 flex min-h-11 flex-wrap items-center gap-2">
              <h2 className="min-w-0 flex-1 truncate font-mono text-sm font-semibold">{current}</h2>
              <a
                href={blobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-[12px] px-3 text-sm font-semibold text-muted hover:bg-raised hover:text-text"
              >
                <ArrowSquareOut size={16} weight="bold" aria-hidden /> Šo failu GitHub
              </a>
            </div>
            {entry ? <FileBody repoRef={repoRef} branch={repo.branch} entry={entry} githubUrl={blobUrl} /> : <CodeNotice>{FILE_ERROR.missing}</CodeNotice>}
          </>
        )}
      </section>
    </div>
  );
}

async function FileBody({
  repoRef,
  branch,
  entry,
  githubUrl,
}: {
  repoRef: RepoRef;
  branch: string;
  entry: { path: string; type: "blob" | "tree"; size: number | null };
  githubUrl: string;
}) {
  const res = await getFileText(repoRef, branch, entry);
  if (!res.ok) return <CodeNotice>{FILE_ERROR[res.error]}</CodeNotice>;
  const name = entry.path.split("/").pop() ?? entry.path;
  if (["md", "markdown"].includes(extensionOf(name)) || /^readme$/i.test(name)) {
    return (
      <div className="rounded-[20px] bg-surface p-5">
        <MarkdownView text={res.text} />
      </div>
    );
  }
  return <CodeLines code={res.text} lang={languageFor(name, res.text.length)} githubUrl={githubUrl} />;
}

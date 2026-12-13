import { highlightCode } from "@/lib/code/highlight";
import { escapeHtml, splitHighlightedLines } from "@/lib/github/parse";

// Kods ar rindu numuriem (punkts 28). Numurs ir saite "#L12": to var nokopēt un iedot citam,
// atverot saiti, rinda ir iezīmēta (:target). Iekrāso serverī, pārlūkam JavaScript nevajag.
// Vairāk rindu nerāda: 300 KB fails ar tukšām rindām citādi dotu simtiem tūkstošu tabulas rindu (drosibas-audits).
export const MAX_CODE_LINES = 5000;

export function CodeLines({ code, lang, githubUrl }: { code: string; lang: string; githubUrl: string }) {
  const full = code.endsWith("\n") ? code.slice(0, -1) : code;
  const all = full.split("\n");
  const cut = all.length > MAX_CODE_LINES;
  const text = cut ? all.slice(0, MAX_CODE_LINES).join("\n") : full;
  // hljs aizvieto visas HTML rakstzīmes pats un atstāj tikai savus <span class="hljs-*">.
  const html = highlightCode(text, lang) ?? escapeHtml(text);
  const lines = splitHighlightedLines(html);
  return (
    <div className="code-block thin-scroll overflow-x-auto rounded-[20px]">
      <table className="w-full border-collapse font-mono text-[13px] leading-[1.6]">
        <tbody>
          {lines.map((line, i) => {
            const n = i + 1;
            return (
              <tr key={n} id={`L${n}`} className="scroll-mt-24 target:bg-[color-mix(in_oklab,var(--saule)_22%,transparent)]">
                <td className="w-0 py-0 pr-3 pl-3 text-right align-top select-none">
                  <a href={`#L${n}`} aria-label={`${n}. rinda`} className="text-muted hover:text-text">
                    {n}
                  </a>
                </td>
                <td className="py-0 pr-4 whitespace-pre" dangerouslySetInnerHTML={{ __html: line || " " }} />
              </tr>
            );
          })}
        </tbody>
      </table>
      {cut && (
        <p role="status" className="px-4 py-3 text-sm text-muted">
          Te redzamas pirmās {MAX_CODE_LINES} rindas no {all.length}.{" "}
          <a href={githubUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent-ink underline underline-offset-2">
            Visu failu atver GitHub
          </a>
          .
        </p>
      )}
    </div>
  );
}

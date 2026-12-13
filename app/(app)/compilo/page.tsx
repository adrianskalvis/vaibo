import type { Metadata } from "next";
import { Code } from "@phosphor-icons/react/dist/ssr";
import { PageHeader } from "@/components/shell/PageHeader";
import { Compilo } from "@/components/compilo/Compilo";
import { findLanguage } from "@/lib/compilo/languages";
import { getSnippet, isClassStudent } from "@/lib/data/compilo";
import { getMe } from "@/lib/data/me";

export const metadata: Metadata = { title: "Vaibo Compilo" };

// Vaibo Compilo (BACKLOG 31): koda palaišana pārlūkā, arī viesim. ?k=<id> atver saglabātu vai kopīgotu kodu.
export default async function CompiloPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const k = typeof params.k === "string" ? params.k : null;
  const valoda = typeof params.valoda === "string" ? params.valoda : null;
  const [me, snippet, inClass] = await Promise.all([getMe(), k ? getSnippet(k) : Promise.resolve(null), isClassStudent()]);
  const initialLanguage = findLanguage(valoda)?.id ?? null;
  return (
    <>
      <PageHeader title="Vaibo Compilo" icon={<Code weight="fill" size={22} />} />
      {k && !snippet && (
        <p role="alert" className="border-b border-line/50 px-4 py-2 text-sm text-muted">
          Šo kodu nevar atvērt. Tas ir izdzēsts vai nav kopīgots.
        </p>
      )}
      <Compilo key={snippet?.id ?? initialLanguage ?? "new"} signedIn={!!me} owner={me?.id ?? "viesis"} initial={snippet} initialLanguage={initialLanguage} inClass={inClass} />
    </>
  );
}

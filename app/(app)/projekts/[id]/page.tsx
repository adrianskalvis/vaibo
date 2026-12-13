import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { ArrowSquareOut, Code, GithubLogo, Hourglass } from "@phosphor-icons/react/dist/ssr";
import { PageHeader } from "@/components/shell/PageHeader";
import { ReportButton } from "@/components/ReportButton";
import { CodeNotice, ProjectCode } from "@/components/ships/ProjectCode";
import { getShip, type ShipView } from "@/lib/data/ships";
import { getSession } from "@/lib/data/me";
import { createRateLimiter } from "@/lib/rate-limit";
import { parseRepoUrl, safeRepoPath } from "@/lib/github/parse";
import { timeAgo } from "@/lib/format";
import { cx } from "@/lib/cx";

// Cilnes "Kods" atvērumi minūtē vienam lietotājam vai IP. GitHub atbildes ir kešā 10 minūtes (lib/github/client.ts),
// šis limits aptur skriptu, kas pārlasa simtiem repozitoriju un iztērē servera GitHub limitu.
const CODE_VIEWS_PER_MINUTE = 40;
const allowCodeView = createRateLimiter(CODE_VIEWS_PER_MINUTE, 60_000);

export async function generateMetadata({ params }: PageProps<"/projekts/[id]">): Promise<Metadata> {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return {};
  return { title: (await getShip(id))?.title ?? "Projekts" };
}

// Projekta lapa (punkts 28): apraksts un cilne "Kods" ar publiskā GitHub repozitorija failiem.
export default async function ProjectPage({ params, searchParams }: PageProps<"/projekts/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const ship = await getShip(id);
  if (!ship) notFound();
  const sp = await searchParams;
  const tab = sp.cilne === "kods" ? "kods" : "apraksts";
  const file = typeof sp.fails === "string" ? sp.fails : null;
  const base = `/projekts/${ship.id}`;

  return (
    <>
      <PageHeader title={ship.title} icon={<Code weight="bold" size={22} />} />
      <div data-color={ship.club_color ?? "debess"} className="mx-auto w-full max-w-6xl flex-1 px-3 py-5 md:px-6">
        <ProjectIntro ship={ship} />
        <nav aria-label="Projekta cilnes" className="mt-5 flex gap-1 border-b border-line/60">
          <TabLink href={base} active={tab === "apraksts"}>
            Par projektu
          </TabLink>
          <TabLink href={`${base}?cilne=kods`} active={tab === "kods"}>
            Kods
          </TabLink>
        </nav>
        <div className="pt-5">{tab === "kods" ? <CodeTab ship={ship} file={file} base={`${base}?cilne=kods`} /> : <About ship={ship} />}</div>
      </div>
    </>
  );
}

function TabLink({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cx(
        "-mb-px inline-flex min-h-11 items-center border-b-2 px-3 font-semibold",
        active ? "border-accent text-text" : "border-transparent text-muted hover:text-text",
      )}
    >
      {children}
    </Link>
  );
}

function ProjectIntro({ ship }: { ship: ShipView }) {
  const pending = ship.status !== "approved";
  return (
    <section className="flex flex-col gap-3">
      <p className="text-sm font-semibold text-muted">
        <Link href={`/u/${ship.author}`} className="underline-offset-2 hover:text-text hover:underline">
          {ship.author}
        </Link>
        {ship.club_name && ship.club_slug && (
          <>
            ,{" "}
            <Link href={`/g/${ship.club_slug}/projekti`} className="underline-offset-2 hover:text-text hover:underline">
              {ship.club_name}
            </Link>
          </>
        )}
        <span className="font-normal">, {timeAgo(ship.created_at)}</span>
      </p>
      <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        <a href={ship.repo_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-[12px] bg-accent px-3 text-on-color">
          <GithubLogo weight="fill" size={16} aria-hidden /> Atvērt GitHub
        </a>
        {ship.demo_url && (
          <a href={ship.demo_url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-[12px] bg-raised px-3">
            <ArrowSquareOut weight="bold" size={16} aria-hidden /> Pamēģināt
          </a>
        )}
        {!pending && <ReportButton targetType="ship" targetId={ship.id} />}
      </div>
      {pending && (
        <p className="flex items-center gap-1.5 text-sm font-medium text-muted">
          <Hourglass weight="fill" size={14} aria-hidden />
          {ship.status === "pending" ? "Gaida apstiprinājumu. Līdz tam projektu redzi tikai tu." : "Nav apstiprināts. Projektu redzi tikai tu."}
        </p>
      )}
    </section>
  );
}

function About({ ship }: { ship: ShipView }) {
  return (
    <div className="max-w-2xl">
      {ship.description ? <p className="text-[15px] whitespace-pre-line">{ship.description}</p> : <p className="text-muted">Autors aprakstu nav pievienojis.</p>}
      <p className="mt-4 text-sm text-muted">
        Kodu un README vari izlasīt cilnē{" "}
        <Link href={`/projekts/${ship.id}?cilne=kods`} className="font-semibold text-accent-ink underline underline-offset-2">
          Kods
        </Link>
        .
      </p>
    </div>
  );
}

async function CodeTab({ ship, file, base }: { ship: ShipView; file: string | null; base: string }) {
  const ref = parseRepoUrl(ship.repo_url);
  if (!ref) return <CodeNotice>Šī saite nav GitHub repozitorijs, tāpēc kodu te parādīt nevar.</CodeNotice>;
  const { user } = await getSession();
  const h = await headers();
  const who = user?.id ?? h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "anon";
  if (!allowCodeView(who)) return <CodeNotice>Tu atvēri pārāk daudz failu. Pagaidi minūti un pārlādē lapu.</CodeNotice>;
  const path = file === null ? null : safeRepoPath(file);
  if (file !== null && path === null) return <CodeNotice>Šāda faila repozitorijā nav.</CodeNotice>;
  return <ProjectCode repoRef={ref} path={path} base={base} />;
}

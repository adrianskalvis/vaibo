import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import { PageHeader } from "@/components/shell/PageHeader";
import { CaptainBoxes, DemoDelete, ReportActions, ShipReview } from "@/components/admin/AdminControls";
import { getMe } from "@/lib/data/me";
import { getCaptains, getDemoCount, getLastBackup, getOpenReports, getPayments } from "@/lib/data/admin";
import { getPendingShips } from "@/lib/data/ships";
import { euro } from "@/lib/stripe";
import { formatDate, timeAgo } from "@/lib/format";

export const metadata: Metadata = { title: "Administrēšana", robots: { index: false } };

const TYPE_LABELS = { post: "Tēma", comment: "Atbilde", message: "Ziņa čatā", profile: "Profils", ship: "Projekts", assignment: "Uzdevums klasē", submission: "Iesniegums vai vērtējums", club_tag: "Grupas birka", compilo_snippet: "Compilo kods" } as const;
// GitHub Action taisa kopiju reizi diennaktī. Vecāka par 26 h nozīmē, ka viena palaišana izkrita.
const BACKUP_STALE_HOURS = 26;

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-[20px] bg-surface p-5">
      <h2 id={id} className="mb-4 font-display text-2xl font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

export default async function AdminPage() {
  const me = await getMe();
  if (!me?.profile.is_global_admin) notFound();
  const [reports, captains, payments, backup, demoCount, ships] = await Promise.all([
    getOpenReports(),
    getCaptains(),
    getPayments(),
    getLastBackup(),
    getDemoCount(),
    getPendingShips(),
  ]);
  // eslint-disable-next-line react-hooks/purity -- servera lapa renderējas vienreiz katram pieprasījumam
  const backupStale = !backup || !backup.ok || Date.now() - new Date(backup.finished_at).getTime() > BACKUP_STALE_HOURS * 3_600_000;

  return (
    <>
      <PageHeader title="Administrēšana" icon={<ShieldCheck weight="fill" size={22} />} />
      <div className="mx-auto w-full max-w-5xl flex-1 space-y-6 overflow-y-auto px-3 py-6 md:px-6">
        <Section id="zinojumi" title={`Ziņojumi (${reports.length})`}>
          {reports.length === 0 ? (
            <p className="text-muted">Atvērtu ziņojumu nav.</p>
          ) : (
            <ul className="space-y-3">
              {reports.map((r) => (
                <li key={r.id} className="rounded-[12px] bg-raised p-4">
                  <p className="text-xs font-semibold text-muted">
                    {TYPE_LABELS[r.target_type]}, ziņoja {r.reporter}, {timeAgo(r.created_at)}
                    {r.deleted && ", saturs jau izdzēsts"}
                  </p>
                  <p className="mt-1 line-clamp-2">
                    {r.href ? (
                      <a href={r.href} className="font-semibold hover:underline">
                        {r.preview}
                      </a>
                    ) : (
                      r.preview
                    )}
                  </p>
                  <p className="mt-1 text-sm text-muted">Iemesls: {r.reason}</p>
                  <div className="mt-3">
                    <ReportActions id={r.id} targetType={r.target_type} deleted={r.deleted} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section id="projekti" title={`Projekti pārbaudei (${ships.length})`}>
          {ships.length === 0 ? (
            <p className="text-muted">Visi projekti pārbaudīti.</p>
          ) : (
            <ul className="space-y-3">
              {ships.map((s) => (
                <li key={s.id} className="rounded-[12px] bg-raised p-4">
                  <p className="font-semibold">{s.title}</p>
                  <p className="text-sm text-muted">
                    {s.author}
                    {s.club && `, ${s.club}`}, {timeAgo(s.created_at)}
                  </p>
                  <a href={s.repo_url} target="_blank" rel="noopener noreferrer" className="mt-1 block text-sm break-all text-[var(--debess-ink)] hover:underline">
                    {s.repo_url}
                  </a>
                  <div className="mt-3">
                    <ShipReview id={s.id} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section id="kapteini" title="Kapteiņi">
          <p className="mb-4 text-sm text-muted">Grupā līdz 5 kapteiņiem. Galvenajā grupā kapteiņi var būt tikai globālie administratori.</p>
          <ul className="space-y-5">
            {captains.map((c) => (
              <li key={c.id} data-color={c.color}>
                <p className="mb-2 flex items-center gap-2 font-semibold">
                  <span className="size-3 rounded-full bg-accent" aria-hidden />
                  {c.name}
                  <span className="text-sm font-normal text-muted">{c.admins.length} no 5</span>
                </p>
                <CaptainBoxes clubId={c.id} clubName={c.name} admins={c.admins} />
              </li>
            ))}
          </ul>
        </Section>

        <div className="grid gap-6 md:grid-cols-2">
          <Section id="maksajumi" title="Maksājumi">
            {payments.length === 0 ? (
              <p className="text-muted">Maksājumu vēl nav.</p>
            ) : (
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-muted">
                  <tr>
                    <th className="pb-2 font-semibold">Kas</th>
                    <th className="pb-2 font-semibold">Summa</th>
                    <th className="pb-2 font-semibold">Datums</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((p) => (
                    <tr key={p.id} className="border-t border-line/50">
                      <td className="py-2">{p.username}</td>
                      <td className="py-2 tabular-nums">
                        {euro(p.amount_cents)}
                        {p.status === "refunded" && " (atmaksāts)"}
                      </td>
                      <td className="py-2">{formatDate(p.paid_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Section>

          <div className="space-y-6">
            <Section id="kopija" title="Rezerves kopija">
              {backup ? (
                <p className={backupStale ? "text-[var(--kirsis-ink)]" : ""}>
                  {backup.ok ? "Izdevās" : "Neizdevās"} {timeAgo(backup.finished_at)}
                  {backup.size_bytes ? `, ${(backup.size_bytes / 1_048_576).toFixed(1)} MB` : ""}
                  {backup.note ? `. ${backup.note}` : ""}
                </p>
              ) : (
                <p className="text-[var(--kirsis-ink)]">Kopiju vēl nav bijis.</p>
              )}
            </Section>
            <Section id="demo" title="Demo dati">
              <p className="mb-3 text-sm text-muted">
                {demoCount} demo lietotāji. Poga dzēš visas rindas ar is_demo. Kontus no Supabase Auth dzēš <code>npm run demo:reset</code>.
              </p>
              <DemoDelete count={demoCount} />
            </Section>
          </div>
        </div>
      </div>
    </>
  );
}

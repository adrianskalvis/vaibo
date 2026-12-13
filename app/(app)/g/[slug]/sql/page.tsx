import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClubHeader } from "@/components/club/ClubHeader";
import { StudentSqlCard } from "@/components/compilo/StudentSqlCard";
import { getChannels, getClub } from "@/lib/data/clubs";
import { getClassSqlStatus } from "@/lib/data/compilo";
import { plural } from "@/lib/format";

export async function generateMetadata({ params }: PageProps<"/g/[slug]/sql">): Promise<Metadata> {
  const { slug } = await params;
  const club = await getClub(slug);
  return { title: club ? `${club.name}, SQL darbi` : "Grupa" };
}

// Skolēnu Compilo SQL datubāzes (BACKLOG 32, migrācija v39). Tiesības pārbauda rpc_class_sql_status:
// redz tikai klases skolotāji un globālie administratori.
export default async function ClassSqlPage({ params }: PageProps<"/g/[slug]/sql">) {
  const { slug } = await params;
  const club = await getClub(slug);
  if (!club || club.kind !== "class") notFound();
  const [channels, students] = await Promise.all([getChannels(club.id), getClassSqlStatus(club.id)]);
  const header = <ClubHeader club={club} channels={channels} kanals="uzdevumi" title="SQL darbi" />;

  if (!students) {
    return (
      <>
        {header}
        <div className="mx-auto w-full max-w-3xl space-y-3 px-3 py-4 md:px-6">
          <h1 className="font-display text-2xl font-bold">SQL darbi</h1>
          <p className="text-muted">Skolēnu SQL darbus redz tikai klases skolotāji.</p>
          <Link href={`/g/${club.slug}/uzdevumi`} className="inline-flex min-h-11 items-center font-semibold text-accent-ink hover:underline">
            Atpakaļ uz uzdevumiem
          </Link>
        </div>
      </>
    );
  }

  const active = students.filter((s) => s.updatedAt).length;
  return (
    <>
      {header}
      <div className="mx-auto w-full max-w-3xl flex-1 space-y-4 px-3 py-4 md:px-6">
        <div>
          <h1 className="font-display text-2xl font-bold">SQL darbi</h1>
          <p className="mt-1 text-sm text-muted">
            {students.length} {plural(students.length, "skolēns", "skolēni")}, {active} {plural(active, "lietojis", "lietojuši")} Compilo SQL.
            Compilo skolēniem saka, ka tu redzi viņu tabulas un vaicājumus.
          </p>
        </div>
        {students.length === 0 ? (
          <p className="rounded-[20px] bg-surface p-6 text-center text-muted">Klasē vēl nav skolēnu. Iedod viņiem klases ielūguma kodu.</p>
        ) : (
          <ul className="space-y-3">
            {students.map((s) => (
              <li key={s.userId}>
                <StudentSqlCard student={s} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

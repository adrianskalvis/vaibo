import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClubHeader } from "@/components/club/ClubHeader";
import { ClubDetailsForm } from "@/components/club/settings/ClubDetailsForm";
import { MemberManager } from "@/components/club/settings/MemberManager";
import { InviteCodeCard, TagManager } from "@/components/club/settings/InviteAndTags";
import { getChannels, getClub } from "@/lib/data/clubs";
import { getMe } from "@/lib/data/me";
import { getForumHref } from "@/lib/data/forum";
import { getClubSettings } from "@/lib/data/club-settings";
import { LeaveClub } from "@/components/club/settings/LeaveClub";

export async function generateMetadata({ params }: PageProps<"/g/[slug]/iestatijumi">): Promise<Metadata> {
  const { slug } = await params;
  const club = await getClub(slug);
  return { title: club ? `${club.name}, iestatījumi` : "Grupa" };
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="rounded-[20px] bg-surface p-4 md:p-5">
      <h2 id={id} className="mb-3 font-display text-lg font-bold">
        {title}
      </h2>
      {children}
    </section>
  );
}

// Grupas iestatījumi (BACKLOG punkts 30). Redz grupas kapteinis (klasē skolotājs) un globālais administrators.
// Tiesības pārbauda datubāze, šī lapa tikai nerāda pogas tiem, kam tās neder.
export default async function ClubSettingsPage({ params }: PageProps<"/g/[slug]/iestatijumi">) {
  const { slug } = await params;
  const club = await getClub(slug);
  if (!club) notFound();
  // Tā pati galvene kā kanāliem: telefonā no tās atveras kanālu saraksts (arī "iestatījumi").
  const channels = await getChannels(club.id);
  const header = <ClubHeader club={club} channels={channels} kanals="iestatijumi" title="iestatījumi" />;
  const title = <h1 className="font-display text-2xl font-bold">Grupas iestatījumi</h1>;

  // Galvenajā grupā ir visi, no tās iziet nevar (rpc_leave_club).
  const canLeave = club.isMember && !club.is_main;

  const leaveSection = (
    <Section id="iziet" title={club.kind === "class" ? "Iziet no klases" : "Iziet no grupas"}>
      <LeaveClub clubId={club.id} isClass={club.kind === "class"} isPrivate={club.visibility === "private"} />
    </Section>
  );

  if (!club.canManage) {
    return (
      <>
        {header}
        <div className="mx-auto w-full max-w-2xl space-y-4 px-3 py-5 md:px-6">
          {title}
          <p className="text-muted">Iestatījumus maina grupas {club.kind === "class" ? "skolotāji" : "kapteiņi"}.</p>
          {canLeave && leaveSection}
          <Link href={`/g/${club.slug}/cats`} className="inline-flex min-h-11 items-center font-semibold text-accent-ink hover:underline">
            Atpakaļ uz grupu
          </Link>
        </div>
      </>
    );
  }

  const [me, settings, forumHref] = await Promise.all([getMe(), getClubSettings(club.id, club.is_main), getForumHref(club)]);
  const visibilityLocked = club.is_main
    ? "Galvenā grupa vienmēr ir atvērta visiem."
    : club.kind === "class"
      ? "Klase vienmēr ir privāta: skolēni ienāk ar pieteikumu vai ielūguma kodu."
      : null;

  return (
    <>
      {header}
      <div className="mx-auto w-full max-w-2xl space-y-4 px-3 py-5 md:px-6">
        {title}
        <Section id="par-grupu" title="Par grupu">
          <ClubDetailsForm club={club} visibilityLocked={visibilityLocked} />
        </Section>
        <Section id="biedri-sadala" title={club.kind === "class" ? "Skolēni un skolotāji" : "Biedri un kapteiņi"}>
          <MemberManager
            clubId={club.id}
            meId={me?.id ?? ""}
            isClass={club.kind === "class"}
            isMain={club.is_main}
            members={settings.members}
            memberTotal={club.member_count}
            canDemoteOthers={Boolean(me && (me.profile.is_global_admin || settings.creatorId === me.id))}
            requests={settings.requests}
            bans={settings.bans}
          />
        </Section>
        {!club.is_main && (
          <Section id="ieluguma-kods" title="Ielūguma kods">
            <p className="mb-3 text-sm text-muted">Ar šo kodu grupā ienāk uzreiz, bez pieteikuma.</p>
            {/* key: pēc biedra izņemšanas datubāze kodu nomaina pati (v30b), kartīte sāk no jaunā koda. */}
            <InviteCodeCard key={settings.inviteCode ?? "nav"} clubId={club.id} initialCode={settings.inviteCode} />
          </Section>
        )}
        {!club.is_main && (
          <Section id="birkas" title="Grupas birkas forumā">
            <TagManager tags={settings.tags} forumHref={forumHref} />
          </Section>
        )}
        <Section id="citur" title="Ko vari darīt citos kanālos">
          <ul className="space-y-2 text-sm">
            <li>
              <Link href={`/g/${club.slug}/cats`} className="inline-flex min-h-11 items-center font-semibold text-accent-ink hover:underline">
                Čats
              </Link>
              : ziņas izvēlnē ar trim punktiem piesprauž ziņu visiem vai noņem cita biedra ziņu.
            </li>
            <li>
              <Link href={`/g/${club.slug}/pasakumi`} className="inline-flex min-h-11 items-center font-semibold text-accent-ink hover:underline">
                Pasākumi
              </Link>
              : izveido pasākumu ar vietu skaitu.
            </li>
            {club.kind === "class" && (
              <li>
                <Link href={`/g/${club.slug}/uzdevumi`} className="inline-flex min-h-11 items-center font-semibold text-accent-ink hover:underline">
                  Uzdevumi
                </Link>
                : izveido uzdevumu, ieliec vērtējumus, sasaisti ar Google Classroom kursu.
              </li>
            )}
          </ul>
        </Section>
        {canLeave && leaveSection}
      </div>
    </>
  );
}

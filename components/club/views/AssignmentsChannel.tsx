import Link from "next/link";
import { AssignmentCard } from "@/components/assignments/AssignmentCard";
import { AssignmentForm } from "@/components/assignments/AssignmentForm";
import { RemindersBar } from "@/components/assignments/RemindersBar";
import { ClassroomPanel } from "@/components/assignments/ClassroomPanel";
import { MascotSlot } from "@/components/ui/MascotSlot";
import { getAssignments, getReminders, getStudents } from "@/lib/data/assignments";
import type { AssignmentStatus } from "@/lib/assignments/status";
import { plural } from "@/lib/format";
import type { ClubView } from "@/lib/data/clubs";
import type { Me } from "@/lib/data/me";

const STUDENT_ORDER: AssignmentStatus[] = ["late", "not_started", "submitted", "graded"];
const SUMMARY_WORDS: Record<AssignmentStatus, [string, string]> = {
  late: ["nokavēts", "nokavēti"],
  not_started: ["nav sākts", "nav sākti"],
  submitted: ["iesniegts", "iesniegti"],
  graded: ["novērtēts", "novērtēti"],
};

// Kanāls "uzdevumi" klases grupā. Skolotājs veido un vērtē, skolēns iesniedz un redz statusu.
export async function AssignmentsChannel({
  club,
  me,
  focusId,
  classroomFailed = false,
}: {
  club: ClubView;
  me: Me | null;
  focusId?: string;
  classroomFailed?: boolean;
}) {
  const isGlobalAdmin = Boolean(me?.profile.is_global_admin);
  const mode = club.isAdmin ? "teacher" : club.isMember ? "student" : isGlobalAdmin ? "viewer" : null;
  if (!me || !mode) {
    return <p className="p-6 text-muted">Uzdevumus redz tikai klases biedri.</p>;
  }
  const seesAll = mode !== "student";
  const [assignments, students, reminders] = await Promise.all([
    getAssignments(club.id, seesAll),
    seesAll ? getStudents(club.id) : Promise.resolve([]),
    mode === "student" ? getReminders(club.slug) : Promise.resolve([]),
  ]);

  const counts = STUDENT_ORDER.map((s) => [s, assignments.filter((a) => a.status === s).length] as const).filter(([, n]) => n > 0);

  return (
    <div className="mx-auto w-full max-w-3xl flex-1 px-3 py-4 md:px-6">
      <RemindersBar slug={club.slug} reminders={reminders} />
      {mode === "teacher" && <ClassroomPanel clubId={club.id} slug={club.slug} failed={classroomFailed} />}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        {mode === "student" ? (
          <p className="text-sm text-muted" data-testid="status-summary">
            {counts.length ? counts.map(([s, n]) => `${n} ${plural(n, ...SUMMARY_WORDS[s])}`).join(", ") : "Uzdevumu vēl nav."}
          </p>
        ) : (
          <p className="text-sm text-muted">
            {students.length} {plural(students.length, "skolēns", "skolēni")} klasē. Iesniegtos darbus redz tikai skolotāji.
          </p>
        )}
        {mode !== "student" && (
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/g/${club.slug}/sql`} className="inline-flex min-h-11 items-center rounded-[12px] px-3 text-sm font-semibold text-accent-ink hover:bg-raised md:min-h-9">
              Skolēnu SQL darbi
            </Link>
            {mode === "teacher" && <AssignmentForm clubId={club.id} slug={club.slug} />}
          </div>
        )}
      </div>

      {assignments.length === 0 ? (
        <div className="rounded-[20px] bg-surface p-8 text-center">
          <MascotSlot mood="muzika" size={112} className="mx-auto mb-3" />
          <p className="font-display text-xl font-bold">Uzdevumu vēl nav.</p>
          <p className="mt-1 text-muted">
            {mode === "teacher" ? "Izveido pirmo uzdevumu vai ielādē tos no Google Classroom." : "Kad klasē būs pirmais uzdevums, tas parādīsies šeit."}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {assignments.map((a) => (
            <li key={a.id}>
              <AssignmentCard clubId={club.id} slug={club.slug} assignment={a} mode={mode} students={students} focused={a.id === focusId} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

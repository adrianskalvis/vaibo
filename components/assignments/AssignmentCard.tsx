import { CalendarCheck, GoogleLogo, LinkSimple } from "@phosphor-icons/react/dist/ssr";
import { ReportButton } from "@/components/ReportButton";
import { AttachmentView } from "@/components/files/AttachmentView";
import { StatusChip } from "@/components/assignments/StatusChip";
import { StudentActions } from "@/components/assignments/StudentActions";
import { AssignmentForm } from "@/components/assignments/AssignmentForm";
import { SubmissionsSheet } from "@/components/assignments/SubmissionsSheet";
import { DeleteAssignmentButton } from "@/components/assignments/DeleteAssignmentButton";
import { SqlCheckSheet } from "@/components/assignments/SqlCheckSheet";
import { SqlSolveSheet } from "@/components/assignments/SqlSolveSheet";
import { ScrollIntoView } from "@/components/assignments/ScrollIntoView";
import { dueLabel, hoursUntil } from "@/lib/assignments/time";
import type { AssignmentView, Student } from "@/lib/data/assignments";
import { cx } from "@/lib/cx";

const SOON_HOURS = 24;

interface Props {
  clubId: string;
  slug: string;
  assignment: AssignmentView;
  // teacher: klases administrators. student: biedrs. viewer: globālais administrators ārpus klases, tikai lasa.
  mode: "teacher" | "student" | "viewer";
  students: Student[];
  focused: boolean;
}

// Viens uzdevums. Skolēns redz savu statusu un pogas, skolotājs redz iesniegumu skaitu un labošanu.
export function AssignmentCard({ clubId, slug, assignment: a, mode, students, focused }: Props) {
  const isTeacher = mode === "teacher";
  const soon = a.due_at !== null && hoursUntil(a.due_at) > 0 && hoursUntil(a.due_at) <= SOON_HOURS;
  return (
    <article
      id={`uzdevums-${a.id}`}
      data-testid="assignment"
      className={cx("scroll-mt-4 rounded-[20px] bg-surface p-4 md:p-5", focused && "ring-2 ring-accent")}
    >
      {focused && <ScrollIntoView targetId={`uzdevums-${a.id}`} />}
      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <h3 className="min-w-0 flex-1 font-display text-xl leading-tight font-bold break-words">{a.title}</h3>
        {mode === "student" && <StatusChip status={a.status} />}
      </div>

      <p className={cx("mt-1.5 flex items-center gap-1.5 text-sm", soon ? "font-semibold text-[var(--saule-ink)]" : "text-muted")}>
        <CalendarCheck weight="fill" size={16} aria-hidden />
        {a.due_at ? `Termiņš ${dueLabel(a.due_at)}` : "Bez termiņa"}
        {a.source === "classroom" && (
          <span className="ml-1 inline-flex items-center gap-1 rounded-full bg-raised px-2 py-0.5 text-xs font-semibold text-text">
            <GoogleLogo weight="fill" size={13} aria-hidden />
            no Classroom
          </span>
        )}
      </p>

      {a.description && <p className="mt-3 text-[15px] whitespace-pre-wrap break-words">{a.description}</p>}

      {(a.link_url || a.classroom_link || a.attachment) && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {a.link_url && (
            <a
              href={a.link_url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-[12px] bg-raised px-3 text-sm font-semibold md:min-h-9"
            >
              <LinkSimple weight="bold" size={16} aria-hidden />
              <span className="truncate">Saite</span>
            </a>
          )}
          {a.classroom_link && (
            <a
              href={a.classroom_link}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-[12px] bg-raised px-3 text-sm font-semibold md:min-h-9"
            >
              <GoogleLogo weight="fill" size={16} aria-hidden />
              Atvērt Classroom
            </a>
          )}
          {a.attachment && <AttachmentView attachment={a.attachment} compact />}
        </div>
      )}

      {!isTeacher && a.mine?.graded_at && (
        <div className="mt-3 rounded-[12px] bg-raised p-3" data-testid="grade">
          <div className="flex items-start gap-2">
            <p className="flex-1 font-semibold">Vērtējums: {a.mine.grade}</p>
            <ReportButton targetType="submission" targetId={a.mine.id} compact />
          </div>
          {a.mine.feedback && <p className="mt-1 text-[15px] whitespace-pre-wrap break-words">{a.mine.feedback}</p>}
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {isTeacher ? (
          <>
            <SubmissionsSheet slug={slug} assignment={a} students={students} />
            <AssignmentForm clubId={clubId} slug={slug} assignment={a} />
            <SqlCheckSheet slug={slug} assignment={a} />
            <DeleteAssignmentButton id={a.id} slug={slug} title={a.title} />
          </>
        ) : mode === "student" && a.sqlCheck ? (
          <>
            {/* SQL uzdevumu iesniedz pārbaude. Iesniegto var atsaukt kā parasti. */}
            {a.status !== "graded" && <SqlSolveSheet slug={slug} assignment={a} check={a.sqlCheck} />}
            {a.status === "submitted" && <StudentActions clubId={clubId} slug={slug} assignment={a} />}
          </>
        ) : mode === "student" ? (
          <StudentActions clubId={clubId} slug={slug} assignment={a} />
        ) : null}
        <ReportButton targetType="assignment" targetId={a.id} compact className="ml-auto" />
      </div>
    </article>
  );
}

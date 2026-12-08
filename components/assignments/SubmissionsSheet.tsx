"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { UsersThree } from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { AttachmentView } from "@/components/files/AttachmentView";
import { StatusChip } from "@/components/assignments/StatusChip";
import { ReportButton } from "@/components/ReportButton";
import { gradeSubmission } from "@/lib/actions/assignments";
import { assignmentStatus, submittedLate } from "@/lib/assignments/status";
import { dueLabel } from "@/lib/assignments/time";
import type { AssignmentView, Student, Submission } from "@/lib/data/assignments";

const field = "min-h-11 w-full rounded-[12px] bg-surface px-3 outline-none focus:ring-2 focus:ring-accent";

// Skolotāja skats: katrs skolēns ar statusu, iesniegto darbu un vērtējuma formu.
export function SubmissionsSheet({ slug, assignment, students }: { slug: string; assignment: AssignmentView; students: Student[] }) {
  const [open, setOpen] = useState(false);
  const byStudent = new Map(assignment.submissions.map((s) => [s.user_id, s]));
  const done = assignment.submissions.length;

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        <UsersThree weight="fill" size={16} aria-hidden />
        Iesniegumi: {done} no {students.length}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={`Iesniegumi: ${assignment.title}`}>
        {students.length === 0 ? (
          <p className="pb-4 text-muted">Klasē vēl nav skolēnu. Iedod klasei ielūguma kodu.</p>
        ) : (
          <ul className="space-y-3 pb-4">
            {students.map((st) => (
              <StudentRow key={st.user_id} slug={slug} assignment={assignment} student={st} submission={byStudent.get(st.user_id) ?? null} />
            ))}
          </ul>
        )}
      </Sheet>
    </>
  );
}

function StudentRow({
  slug,
  assignment,
  student,
  submission,
}: {
  slug: string;
  assignment: AssignmentView;
  student: Student;
  submission: Submission | null;
}) {
  const router = useRouter();
  const [grade, setGrade] = useState(submission?.grade ?? "");
  const [feedback, setFeedback] = useState(submission?.feedback ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const status = assignmentStatus(assignment.due_at, submission);
  const idp = `g-${assignment.id.slice(0, 6)}-${student.user_id.slice(0, 6)}`;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    start(async () => {
      const res = await gradeSubmission(assignment.id, student.user_id, slug, { grade, feedback });
      if (!res.ok) return setError(res.error ?? "Neizdevās.");
      setSaved(true);
      router.refresh();
    });
  };

  return (
    <li className="rounded-[12px] bg-raised p-3" data-testid="submission-row">
      <div className="flex items-center gap-2.5">
        <Avatar src={student.avatar_url} name={student.username} userId={student.user_id} size={32} />
        <span className="min-w-0 flex-1 truncate font-semibold">{student.username}</span>
        <StatusChip status={status} />
        {submission && <ReportButton targetType="submission" targetId={submission.id} compact />}
      </div>
      {submission && (
        <div className="mt-2 space-y-2 text-[15px]">
          <p className="text-sm text-muted">
            Iesniegts {dueLabel(submission.submitted_at)}
            {submittedLate(assignment.due_at, submission.submitted_at) && <span className="font-semibold text-[var(--kirsis-ink)]">, pēc termiņa</span>}
          </p>
          {submission.body && <p className="whitespace-pre-wrap break-words">{submission.body}</p>}
          {submission.link_url && (
            <a href={submission.link_url} target="_blank" rel="noopener noreferrer nofollow" className="block truncate font-semibold text-text underline underline-offset-2">
              {submission.link_url}
            </a>
          )}
          {submission.attachment && <AttachmentView attachment={submission.attachment} compact />}
          <form onSubmit={save} className="grid gap-2 pt-1 sm:grid-cols-[8rem_1fr]">
            <div>
              <label htmlFor={`${idp}-grade`} className="mb-1 block text-xs font-semibold text-muted">
                Vērtējums
              </label>
              <input id={`${idp}-grade`} value={grade} onChange={(e) => setGrade(e.target.value)} maxLength={20} className={field} placeholder="9 vai ieskaitīts" />
            </div>
            <div>
              <label htmlFor={`${idp}-fb`} className="mb-1 block text-xs font-semibold text-muted">
                Komentārs skolēnam
              </label>
              <textarea id={`${idp}-fb`} value={feedback} onChange={(e) => setFeedback(e.target.value)} rows={2} maxLength={2000} className={`${field} py-2`} />
            </div>
            <Button type="submit" size="md" disabled={pending} className="sm:col-span-2 sm:justify-self-end">
              {pending ? "Saglabāju" : "Saglabāt"}
            </Button>
          </form>
          {error && (
            <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
              {error}
            </p>
          )}
          {saved && !error && !pending && (
            <p className="text-sm text-muted" role="status">
              Vērtējums saglabāts. Tas jau redzams uzdevumu sarakstā.
            </p>
          )}
        </div>
      )}
    </li>
  );
}

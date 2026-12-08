// Uzdevuma statuss skolēnam. Tie paši noteikumi kā datubāzes vaibo_assignment_status (migrācija v22).
export const ASSIGNMENT_STATUSES = ["not_started", "submitted", "graded", "late"] as const;
export type AssignmentStatus = (typeof ASSIGNMENT_STATUSES)[number];

export const STATUS_LABEL: Record<AssignmentStatus, string> = {
  not_started: "Nav sākts",
  submitted: "Iesniegts",
  graded: "Novērtēts",
  late: "Nokavēts",
};

// Krāsa no grupas paletes: zaļš gatavs, ķirsis nokavēts, saule gaida vērtējumu.
export const STATUS_COLOR: Record<AssignmentStatus, "zale" | "kirsis" | "saule" | "debess"> = {
  not_started: "debess",
  submitted: "saule",
  graded: "zale",
  late: "kirsis",
};

export interface SubmissionState {
  submitted_at: string | null;
  graded_at: string | null;
}

export function assignmentStatus(dueAt: string | null, submission: SubmissionState | null, now: Date = new Date()): AssignmentStatus {
  if (submission?.graded_at) return "graded";
  if (submission?.submitted_at) return "submitted";
  if (dueAt && new Date(dueAt).getTime() < now.getTime()) return "late";
  return "not_started";
}

// Kārtība sarakstā: tuvākais termiņš augšā, bez termiņa beigās, pēc tam jaunākie.
export function compareByDue(a: { due_at: string | null; created_at: string }, b: { due_at: string | null; created_at: string }): number {
  if (a.due_at && b.due_at) return a.due_at.localeCompare(b.due_at);
  if (a.due_at) return -1;
  if (b.due_at) return 1;
  return b.created_at.localeCompare(a.created_at);
}

// Iesniegts pēc termiņa: skolotājam rāda zīmi "pēc termiņa".
export function submittedLate(dueAt: string | null, submittedAt: string | null): boolean {
  return Boolean(dueAt && submittedAt && new Date(submittedAt).getTime() > new Date(dueAt).getTime());
}

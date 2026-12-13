import "server-only";
import { cache } from "react";
import { getSession } from "@/lib/data/me";
import { attachmentsById, type Attachment } from "@/lib/files/attachment";
import { assignmentStatus, compareByDue, type AssignmentStatus } from "@/lib/assignments/status";
import { parseSqlSetup, type SqlCheckSetup } from "@/lib/compilo/sql-task";

// Uzdevumi klases grupā (migrācija v22). RLS: uzdevumus lasa grupas biedri, iesniegumus tikai autors,
// klases skolotāji un globālie administratori. Tāpēc skolēns ar to pašu vaicājumu redz tikai savu iesniegumu.

const ASSIGNMENT_COLUMNS =
  "id, club_id, title, description, due_at, link_url, attachment_id, created_at, source, classroom_link, deleted_at";
const SUBMISSION_COLUMNS = "id, assignment_id, user_id, body, link_url, attachment_id, submitted_at, grade, feedback, graded_at";

export interface Submission {
  id: string;
  assignment_id: string;
  user_id: string;
  body: string | null;
  link_url: string | null;
  attachment: Attachment | null;
  submitted_at: string;
  grade: string | null;
  feedback: string | null;
  graded_at: string | null;
}

export interface AssignmentView {
  id: string;
  title: string;
  description: string | null;
  due_at: string | null;
  link_url: string | null;
  attachment: Attachment | null;
  created_at: string;
  source: "vaibo" | "classroom";
  classroom_link: string | null;
  // Skolēnam: paša iesniegums un statuss. Skolotājam: null un "not_started".
  mine: Submission | null;
  status: AssignmentStatus;
  // Skolotājam: visi iesniegumi. Skolēnam: tukšs.
  submissions: Submission[];
  // SQL pārbaude (migrācija v40): sākuma SQL un vai rindu secība ir svarīga. null, ja pārbaudes nav.
  sqlCheck: SqlCheckSetup | null;
}

export interface Student {
  user_id: string;
  username: string;
  avatar_url: string | null;
}

interface AssignmentRow {
  id: string;
  title: string;
  description: string | null;
  due_at: string | null;
  link_url: string | null;
  attachment_id: string | null;
  created_at: string;
  source: "vaibo" | "classroom";
  classroom_link: string | null;
}

interface SubmissionRow extends Omit<Submission, "attachment"> {
  attachment_id: string | null;
}

export const getAssignments = cache(async (clubId: string, isTeacher: boolean): Promise<AssignmentView[]> => {
  const { sb, user } = await getSession();
  if (!user) return [];
  const { data, error } = await sb
    .from("assignments")
    .select(ASSIGNMENT_COLUMNS)
    .eq("club_id", clubId)
    .is("deleted_at", null)
    .order("due_at", { ascending: true, nullsFirst: false })
    .limit(200);
  if (error) {
    console.error("getAssignments", error.message);
    return [];
  }
  const rows = (data ?? []) as AssignmentRow[];
  if (rows.length === 0) return [];

  let subsQuery = sb.from("assignment_submissions").select(SUBMISSION_COLUMNS).in(
    "assignment_id",
    rows.map((r) => r.id),
  );
  if (!isTeacher) subsQuery = subsQuery.eq("user_id", user.id);
  const { data: subData, error: subError } = await subsQuery.limit(5000);
  if (subError) console.error("getAssignments submissions", subError.message);
  const subRows = (subData ?? []) as SubmissionRow[];

  const [files, sqlChecks] = await Promise.all([
    attachmentsById(sb, [...rows.map((r) => r.attachment_id), ...subRows.map((s) => s.attachment_id)]),
    sqlChecksById(sb, rows.map((r) => r.id)),
  ]);
  const toSubmission = (s: SubmissionRow): Submission => ({
    id: s.id,
    assignment_id: s.assignment_id,
    user_id: s.user_id,
    body: s.body,
    link_url: s.link_url,
    attachment: s.attachment_id ? (files[s.attachment_id] ?? null) : null,
    submitted_at: s.submitted_at,
    grade: s.grade,
    feedback: s.feedback,
    graded_at: s.graded_at,
  });

  return rows
    .map((r) => {
      const subs = subRows.filter((s) => s.assignment_id === r.id).map(toSubmission);
      const mine = isTeacher ? null : (subs.find((s) => s.user_id === user.id) ?? null);
      return {
        id: r.id,
        title: r.title,
        description: r.description,
        due_at: r.due_at,
        link_url: r.link_url,
        attachment: r.attachment_id ? (files[r.attachment_id] ?? null) : null,
        created_at: r.created_at,
        source: r.source,
        classroom_link: r.classroom_link,
        mine,
        status: isTeacher ? "not_started" : assignmentStatus(r.due_at, mine),
        submissions: isTeacher ? subs : [],
        sqlCheck: sqlChecks.get(r.id) ?? null,
      } satisfies AssignmentView;
    })
    .sort(compareByDue);
});

type Client = Awaited<ReturnType<typeof getSession>>["sb"];

// Pa vienam rpc_sql_check_setup katram uzdevumam: funkcija atgriež vienu uzdevumu, un klasē uzdevumu ir maz.
// Ja migrācija v40 vēl nav mākonī vai rpc atsaka, uzdevums paliek bez pārbaudes, un lapa strādā kā līdz šim.
async function sqlChecksById(sb: Client, ids: string[]): Promise<Map<string, SqlCheckSetup>> {
  const results = await Promise.all(ids.map((id) => sb.rpc("rpc_sql_check_setup", { p_assignment: id })));
  const checks = new Map<string, SqlCheckSetup>();
  const firstError = results.find((r) => r.error)?.error;
  if (firstError) console.error("getAssignments sql checks", firstError.message);
  results.forEach((r, i) => {
    const check = r.error ? null : parseSqlSetup(r.data);
    if (check) checks.set(ids[i], check);
  });
  return checks;
}

// Klases skolēni: biedri bez skolotājiem (administratoriem).
export const getStudents = cache(async (clubId: string): Promise<Student[]> => {
  const { sb } = await getSession();
  const { data, error } = await sb
    .from("club_members")
    .select("user_id, role, profiles(username, avatar_url)")
    .eq("club_id", clubId)
    .eq("role", "member")
    .limit(500);
  if (error) console.error("getStudents", error.message);
  return (data ?? [])
    .filter((row) => row.profiles)
    .map((row) => {
      const p = row.profiles as unknown as { username: string; avatar_url: string | null };
      return { user_id: row.user_id, username: p.username, avatar_url: p.avatar_url };
    })
    .sort((a, b) => a.username.localeCompare(b.username, "lv"));
});

export interface Reminder {
  id: number;
  title: string;
  link: string;
  created_at: string;
}

// Nelasītie atgādinājumi par termiņiem šajā grupā. Zvaniņš visai lietotnei būs punktā 10.
export const getReminders = cache(async (clubSlug: string): Promise<Reminder[]> => {
  const { sb, user } = await getSession();
  if (!user) return [];
  const { data, error } = await sb
    .from("notifications")
    .select("id, title, link, created_at")
    .eq("user_id", user.id)
    .is("read_at", null)
    .like("link", `/g/${clubSlug}/uzdevumi%`)
    // 2 h atgādinājums pirms 24 h: RemindersBar katram uzdevumam rāda pirmo.
    .order("kind", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(10);
  if (error) console.error("getReminders", error.message);
  return (data ?? []) as Reminder[];
});

export interface ClassroomLink {
  course_id: string;
  course_name: string | null;
  last_synced_at: string | null;
  last_error: string | null;
}

// RLS: lasa tikai klases skolotāji un globālie administratori.
export const getClassroomLink = cache(async (clubId: string): Promise<ClassroomLink | null> => {
  const { sb } = await getSession();
  const { data, error } = await sb
    .from("classroom_links")
    .select("course_id, course_name, last_synced_at, last_error")
    .eq("club_id", clubId)
    .maybeSingle();
  if (error) console.error("getClassroomLink", error.message);
  return (data as ClassroomLink | null) ?? null;
});

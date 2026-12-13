"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { httpsUrlOk, safeText } from "@/lib/text-input";
import { getSession } from "@/lib/data/me";
import { rigaLocalToUtc } from "@/lib/assignments/time";
import type { AssignmentStatus } from "@/lib/assignments/status";
import type { ActionResult } from "@/lib/types";
import { userDbMessage } from "@/lib/actions/db-message";
import {
  checkResultSchema,
  parseCheckResponse,
  parseCheckResult,
  parseSqlSetup,
  SQL_QUERY_MAX,
  SQL_SETUP_MAX,
  type CheckResponse,
  type CheckResult,
} from "@/lib/compilo/sql-task";

// Uzdevumi klasē. Tiesības pārbauda datubāze (rpc_* migrācijā v22): veido un vērtē tikai skolotājs,
// iesniedz tikai klases skolēns. Šeit tikai ievades pārbaude un saprotams kļūdas teksts.

const uuid = z.uuid();
const LINK_MAX = 500;

const optionalHttpsLink = z
  .union([
    z.literal(""),
    z
      .url({ protocol: /^https$/, error: "Saitei jāsākas ar https://" })
      .refine((v) => httpsUrlOk(v, LINK_MAX), "Saitē nedrīkst būt atstarpes un neredzamas zīmes. Līdz 500 zīmēm."),
  ])
  .optional();

const assignmentSchema = z.object({
  title: safeText({ min: 3, max: 140, minMessage: "Nosaukumam vajag vismaz 3 zīmes." }),
  description: safeText({ max: 4000, multiline: true, maxMessage: "Apraksts līdz 4000 zīmēm." }).optional(),
  // Rīgas laiks no <input type="datetime-local">, piemēram 2026-12-10T23:59. Tukšs: bez termiņa.
  due: z.string().trim().max(16).optional(),
  linkUrl: optionalHttpsLink,
  attachmentId: uuid.optional().nullable(),
});

function dbError(scope: string, message: string, fallback = "Neizdevās. Pamēģini vēlreiz.") {
  console.error(scope, message);
  return userDbMessage(message, 160, fallback);
}

function parseDue(due: string | undefined): { ok: true; value: string | null } | { ok: false } {
  if (!due) return { ok: true, value: null };
  const utc = rigaLocalToUtc(due);
  return utc ? { ok: true, value: utc } : { ok: false };
}

function refresh(clubSlug: string) {
  revalidatePath(`/g/${clubSlug}/uzdevumi`);
}

const clubSlug = z.string().regex(/^[a-z0-9-]{2,40}$/);

export async function createAssignment(
  clubId: string,
  slug: string,
  input: z.input<typeof assignmentSchema>,
): Promise<ActionResult<{ id: string }>> {
  if (!uuid.safeParse(clubId).success || !clubSlug.safeParse(slug).success) return { ok: false, error: "Nepareiza grupa." };
  const parsed = assignmentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Pārbaudi laukus." };
  const due = parseDue(parsed.data.due);
  if (!due.ok) return { ok: false, error: "Termiņš nav derīgs datums. Izvēlies to kalendārā." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { data, error } = await sb.rpc("rpc_create_assignment", {
    p_club: clubId,
    p_title: parsed.data.title,
    p_description: parsed.data.description || null,
    p_due_at: due.value,
    p_link_url: parsed.data.linkUrl || null,
    p_attachment: parsed.data.attachmentId ?? null,
  });
  if (error) return { ok: false, error: dbError("createAssignment", error.message) };
  refresh(slug);
  return { ok: true, data: { id: String(data) } };
}

export async function updateAssignment(id: string, slug: string, input: z.input<typeof assignmentSchema>): Promise<ActionResult> {
  if (!uuid.safeParse(id).success || !clubSlug.safeParse(slug).success) return { ok: false, error: "Nepareizs uzdevums." };
  const parsed = assignmentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Pārbaudi laukus." };
  const due = parseDue(parsed.data.due);
  if (!due.ok) return { ok: false, error: "Termiņš nav derīgs datums. Izvēlies to kalendārā." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_update_assignment", {
    p_id: id,
    p_title: parsed.data.title,
    p_description: parsed.data.description || null,
    p_due_at: due.value,
    p_link_url: parsed.data.linkUrl || null,
    p_attachment: parsed.data.attachmentId ?? null,
  });
  if (error) return { ok: false, error: dbError("updateAssignment", error.message) };
  refresh(slug);
  return { ok: true };
}

export async function deleteAssignment(id: string, slug: string): Promise<ActionResult> {
  if (!uuid.safeParse(id).success || !clubSlug.safeParse(slug).success) return { ok: false, error: "Nepareizs uzdevums." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_delete_assignment", { p_id: id });
  if (error) return { ok: false, error: dbError("deleteAssignment", error.message) };
  refresh(slug);
  return { ok: true };
}

const submitSchema = z.object({
  body: safeText({ max: 2000, multiline: true, maxMessage: "Teksts līdz 2000 zīmēm." }).optional(),
  linkUrl: optionalHttpsLink,
  attachmentId: uuid.optional().nullable(),
});

// Tukšs iesniegums ir "Izdarīts" bez faila: skolēns atzīmē, ka darbs ir paveikts.
export async function submitAssignment(
  assignmentId: string,
  slug: string,
  input: z.input<typeof submitSchema>,
): Promise<ActionResult<{ status: AssignmentStatus }>> {
  if (!uuid.safeParse(assignmentId).success || !clubSlug.safeParse(slug).success) return { ok: false, error: "Nepareizs uzdevums." };
  const parsed = submitSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Pārbaudi laukus." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { data, error } = await sb.rpc("rpc_submit_assignment", {
    p_assignment: assignmentId,
    p_body: parsed.data.body || null,
    p_link_url: parsed.data.linkUrl || null,
    p_attachment: parsed.data.attachmentId ?? null,
  });
  if (error) return { ok: false, error: dbError("submitAssignment", error.message) };
  refresh(slug);
  return { ok: true, data: { status: String(data) as AssignmentStatus } };
}

export async function unsubmitAssignment(assignmentId: string, slug: string): Promise<ActionResult> {
  if (!uuid.safeParse(assignmentId).success || !clubSlug.safeParse(slug).success) return { ok: false, error: "Nepareizs uzdevums." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_unsubmit_assignment", { p_assignment: assignmentId });
  if (error) return { ok: false, error: dbError("unsubmitAssignment", error.message) };
  refresh(slug);
  return { ok: true };
}

const gradeSchema = z.object({
  grade: safeText({ min: 1, max: 20, minMessage: "Ieraksti vērtējumu.", maxMessage: "Vērtējums līdz 20 zīmēm." }),
  feedback: safeText({ max: 2000, multiline: true, maxMessage: "Komentārs līdz 2000 zīmēm." }).optional(),
});

export async function gradeSubmission(
  assignmentId: string,
  studentId: string,
  slug: string,
  input: z.input<typeof gradeSchema>,
): Promise<ActionResult> {
  if (!uuid.safeParse(assignmentId).success || !uuid.safeParse(studentId).success || !clubSlug.safeParse(slug).success) {
    return { ok: false, error: "Nepareizi dati." };
  }
  const parsed = gradeSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Pārbaudi laukus." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_grade_submission", {
    p_assignment: assignmentId,
    p_user: studentId,
    p_grade: parsed.data.grade,
    p_feedback: parsed.data.feedback || null,
  });
  if (error) return { ok: false, error: dbError("gradeSubmission", error.message) };
  refresh(slug);
  return { ok: true };
}

export async function markRemindersRead(ids: number[], slug: string): Promise<ActionResult> {
  const parsed = z.array(z.number().int().positive()).min(1).max(50).safeParse(ids);
  if (!parsed.success || !clubSlug.safeParse(slug).success) return { ok: false, error: "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_mark_notifications_read", { p_ids: parsed.data });
  if (error) return { ok: false, error: dbError("markRemindersRead", error.message) };
  refresh(slug);
  return { ok: true };
}

// SQL pārbaude (BACKLOG 32, migrācija v40). Iestata un noņem skolotājs, pārbauda klases skolēns.
// Ja pārbaude izdodas, datubāze pati iesniedz darbu ar vaicājumu kā tekstu.

const sqlCheckSchema = z.object({
  setup: z.string().max(SQL_SETUP_MAX, `Sākuma SQL līdz ${SQL_SETUP_MAX} zīmēm.`),
  expected: checkResultSchema,
  ordered: z.boolean(),
});

const sqlAttemptSchema = z.object({
  query: z
    .string()
    .trim()
    .min(1, "Ieraksti vaicājumu.")
    .max(SQL_QUERY_MAX, `Vaicājums līdz ${SQL_QUERY_MAX} zīmēm.`),
  result: checkResultSchema,
});

export async function setSqlCheck(assignmentId: string, slug: string, input: z.input<typeof sqlCheckSchema>): Promise<ActionResult> {
  if (!uuid.safeParse(assignmentId).success || !clubSlug.safeParse(slug).success) return { ok: false, error: "Nepareizs uzdevums." };
  const parsed = sqlCheckSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Pārbaudi laukus." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_set_sql_check", {
    p_assignment: assignmentId,
    p_setup: parsed.data.setup,
    p_expected: parsed.data.expected,
    p_ordered: parsed.data.ordered,
  });
  if (error) return { ok: false, error: dbError("setSqlCheck", error.message) };
  refresh(slug);
  return { ok: true };
}

export async function clearSqlCheck(assignmentId: string, slug: string): Promise<ActionResult> {
  if (!uuid.safeParse(assignmentId).success || !clubSlug.safeParse(slug).success) return { ok: false, error: "Nepareizs uzdevums." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_clear_sql_check", { p_assignment: assignmentId });
  if (error) return { ok: false, error: dbError("clearSqlCheck", error.message) };
  refresh(slug);
  return { ok: true };
}

// Skolotājam: saglabātais gaidītais rezultāts. null, ja pārbaudes nav.
export async function getSqlExpected(assignmentId: string): Promise<ActionResult<{ expected: CheckResult | null }>> {
  if (!uuid.safeParse(assignmentId).success) return { ok: false, error: "Nepareizs uzdevums." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { data, error } = await sb.rpc("rpc_sql_check_expected", { p_assignment: assignmentId });
  if (error) return { ok: false, error: dbError("getSqlExpected", error.message) };
  return { ok: true, data: { expected: parseCheckResult(data) } };
}

// Klases biedram: sākuma SQL un vai secība ir svarīga. null, ja pārbaudes nav.
export async function getSqlSetup(assignmentId: string): Promise<ActionResult<{ setup: string; ordered: boolean } | null>> {
  if (!uuid.safeParse(assignmentId).success) return { ok: false, error: "Nepareizs uzdevums." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { data, error } = await sb.rpc("rpc_sql_check_setup", { p_assignment: assignmentId });
  if (error) return { ok: false, error: dbError("getSqlSetup", error.message) };
  return { ok: true, data: parseSqlSetup(data) };
}

export async function checkSqlAssignment(
  assignmentId: string,
  slug: string,
  input: z.input<typeof sqlAttemptSchema>,
): Promise<ActionResult<CheckResponse>> {
  if (!uuid.safeParse(assignmentId).success || !clubSlug.safeParse(slug).success) return { ok: false, error: "Nepareizs uzdevums." };
  const parsed = sqlAttemptSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Pārbaudi laukus." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { data, error } = await sb.rpc("rpc_check_sql_assignment", {
    p_assignment: assignmentId,
    p_query: parsed.data.query,
    p_result: parsed.data.result,
  });
  if (error) return { ok: false, error: dbError("checkSqlAssignment", error.message) };
  const response = parseCheckResponse(data);
  if (response.passed) refresh(slug);
  return { ok: true, data: response };
}

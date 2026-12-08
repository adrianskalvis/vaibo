// Classroom kursa piesaiste grupai un uzdevumu imports (BACKLOG punkts 13, migrācija v22).
// Tiesības (vai lietotājs ir grupas skolotājs vai administrators) pārbauda izsaucējs pirms linkCourse un syncClub.
// Imports lieto tā cilvēka Google piekļuvi, kurš kursu piesaistīja (classroom_links.linked_by).
import "server-only";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { ClassroomApiError, listCourseWork } from "./api";
import { cleanCourseName, isCourseId, type ClassroomWorkItem } from "./parse";
import { getAccessToken, revokeTokens } from "./tokens";

const LOG = "classroom sync";
const MAX_ERROR = 300;
const MAX_LINKS_PER_RUN = 500;
const UUID = z.uuid();

export const SYNC_ERRORS = {
  notLinked: "Classroom kurss nav piesaistīts. Vispirms izvēlies kursu.",
  expired: "Google piekļuve beigusies. Piesaisti Classroom vēlreiz.",
  forbidden: "Google neļauj lasīt šo kursu. Pārbaudi, vai tu to vadi.",
  notFound: "Classroom kurss nav atrasts. Piesaisti citu kursu.",
  unavailable: "Classroom neatbild. Pamēģini vēlāk.",
  save: "Uzdevumus neizdevās saglabāt. Pamēģini vēlreiz.",
  notTeacher: "Kursu piesaistīja cilvēks, kurš vairs nav šīs klases skolotājs. Piesaisti Classroom vēlreiz.",
  badInput: "Nederīgs kurss. Izvēlies kursu no saraksta.",
} as const;

export type SyncResult = { ok: true; count: number } | { ok: false; error: string };
export type LinkResult = { ok: true } | { ok: false; error: string };

interface LinkRow {
  club_id: string;
  course_id: string;
  linked_by: string | null;
}

export async function linkCourse(clubId: string, userId: string, courseId: string, courseName: string): Promise<LinkResult> {
  if (!UUID.safeParse(clubId).success || !UUID.safeParse(userId).success || !isCourseId(courseId)) {
    return { ok: false, error: SYNC_ERRORS.badInput };
  }
  const { error } = await createAdminClient()
    .from("classroom_links")
    .upsert(
      { club_id: clubId, course_id: courseId, course_name: cleanCourseName(courseName) || `Kurss ${courseId}`, linked_by: userId, last_error: null },
      { onConflict: "club_id" },
    );
  if (error) {
    console.error(LOG, "link", error.message);
    return { ok: false, error: SYNC_ERRORS.save };
  }
  return { ok: true };
}

function apiErrorMessage(err: unknown): string {
  if (!(err instanceof ClassroomApiError)) return SYNC_ERRORS.unavailable;
  if (err.status === 401) return SYNC_ERRORS.expired;
  if (err.status === 403) return SYNC_ERRORS.forbidden;
  if (err.status === 404 || err.status === 400) return SYNC_ERRORS.notFound;
  return SYNC_ERRORS.unavailable;
}

async function recordResult(clubId: string, result: SyncResult): Promise<void> {
  const patch = result.ok
    ? { last_synced_at: new Date().toISOString(), last_error: null }
    : { last_error: result.error.slice(0, MAX_ERROR) };
  const { error } = await createAdminClient().from("classroom_links").update(patch).eq("club_id", clubId);
  if (error) console.error(LOG, "record", error.message);
}

async function fetchItems(link: LinkRow): Promise<{ ok: true; items: ClassroomWorkItem[] } | { ok: false; error: string }> {
  const token = link.linked_by ? await getAccessToken(link.linked_by) : null;
  if (!token) return { ok: false, error: SYNC_ERRORS.expired };
  try {
    return { ok: true, items: await listCourseWork(token, link.course_id) };
  } catch (err) {
    console.error(LOG, "courseWork", err instanceof Error ? err.message : "nezināma kļūda");
    return { ok: false, error: apiErrorMessage(err) };
  }
}

async function importItems(link: LinkRow, items: ClassroomWorkItem[]): Promise<SyncResult> {
  const { data, error } = await createAdminClient().rpc("vaibo_classroom_upsert", {
    p_club: link.club_id,
    p_course_id: link.course_id,
    p_items: items,
  });
  if (error) {
    console.error(LOG, "upsert", error.message);
    return { ok: false, error: SYNC_ERRORS.save };
  }
  return { ok: true, count: typeof data === "number" ? data : 0 };
}

// Piesaistītājs joprojām ir šīs klases skolotājs. Citādi viņa Google piekļuvi vairs nelieto (drosibas-audits, cikls 3).
async function linkerStillTeaches(link: LinkRow): Promise<boolean> {
  if (!link.linked_by) return false;
  const { data, error } = await createAdminClient()
    .from("club_members")
    .select("role, clubs!inner(kind)")
    .eq("club_id", link.club_id)
    .eq("user_id", link.linked_by)
    .maybeSingle();
  if (error) console.error(LOG, "teacher", error.message);
  const kind = (data?.clubs as unknown as { kind: string } | null)?.kind;
  return data?.role === "admin" && kind === "class";
}

async function syncLink(link: LinkRow): Promise<SyncResult> {
  if (!(await linkerStillTeaches(link))) {
    const result: SyncResult = { ok: false, error: SYNC_ERRORS.notTeacher };
    await recordResult(link.club_id, result);
    return result;
  }
  const fetched = await fetchItems(link);
  const result = fetched.ok ? await importItems(link, fetched.items) : fetched;
  await recordResult(link.club_id, result);
  return result;
}

export async function syncClub(clubId: string): Promise<SyncResult> {
  if (!UUID.safeParse(clubId).success) return { ok: false, error: SYNC_ERRORS.notLinked };
  const { data, error } = await createAdminClient()
    .from("classroom_links")
    .select("club_id, course_id, linked_by")
    .eq("club_id", clubId)
    .maybeSingle();
  if (error) {
    console.error(LOG, "select", error.message);
    return { ok: false, error: SYNC_ERRORS.unavailable };
  }
  if (!data) return { ok: false, error: SYNC_ERRORS.notLinked };
  return syncLink(data as LinkRow);
}

// Visas piesaistītās grupas pēc kārtas, vecākā sinhronizācija pirmā. Viena grupa nekļūdās citas vietā.
export async function syncAll(): Promise<Array<{ clubId: string; result: SyncResult }>> {
  const { data, error } = await createAdminClient()
    .from("classroom_links")
    .select("club_id, course_id, linked_by")
    .order("last_synced_at", { ascending: true, nullsFirst: true })
    .limit(MAX_LINKS_PER_RUN);
  if (error) throw new Error(`classroom_links: ${error.message}`);
  const results: Array<{ clubId: string; result: SyncResult }> = [];
  for (const link of (data ?? []) as LinkRow[]) {
    results.push({ clubId: link.club_id, result: await syncLink(link) });
  }
  return results;
}

// Atsaista kursu no klases. Google piekļuvi atsauc tikai tad, ja piesaistītājam nav citu piesaistītu klašu.
export async function unlinkClub(clubId: string): Promise<LinkResult> {
  if (!UUID.safeParse(clubId).success) return { ok: false, error: SYNC_ERRORS.badInput };
  const admin = createAdminClient();
  const { data, error } = await admin.from("classroom_links").delete().eq("club_id", clubId).select("linked_by").maybeSingle();
  if (error) {
    console.error(LOG, "unlink", error.message);
    return { ok: false, error: SYNC_ERRORS.save };
  }
  const linkedBy = (data as { linked_by: string | null } | null)?.linked_by;
  if (linkedBy) {
    const { count } = await admin.from("classroom_links").select("club_id", { count: "exact", head: true }).eq("linked_by", linkedBy);
    if (!count) await revokeTokens(linkedBy);
  }
  return { ok: true };
}

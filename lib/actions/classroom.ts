"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/data/me";
import { createRateLimiter } from "@/lib/rate-limit";
import { listCourses } from "@/lib/classroom/api";
import { getAccessToken } from "@/lib/classroom/tokens";
import { linkCourse, syncClub, unlinkClub, SYNC_ERRORS } from "@/lib/classroom/sync";
import { isCourseId, type ClassroomCourse } from "@/lib/classroom/parse";
import type { ActionResult } from "@/lib/types";

// Classroom imports skolotājam. sync.ts strādā ar servisa atslēgu, tāpēc tiesības pārbauda šeit:
// lietotājs ir šīs klases administrators (skolotājs), to rāda RLS lasījums ar paša sesiju.

const uuid = z.uuid();
const slugSchema = z.string().regex(/^[a-z0-9-]{2,40}$/);
const SYNC_PER_MINUTE = 6;
const syncLimiter = createRateLimiter(SYNC_PER_MINUTE, 60_000);

async function requireTeacher(clubId: string): Promise<{ ok: true; userId: string } | { ok: false; error: string }> {
  if (!uuid.safeParse(clubId).success) return { ok: false, error: "Nepareiza grupa." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const [{ data: club }, { data: member }] = await Promise.all([
    sb.from("clubs").select("kind").eq("id", clubId).maybeSingle(),
    sb.from("club_members").select("role").eq("club_id", clubId).eq("user_id", user.id).maybeSingle(),
  ]);
  if (club?.kind !== "class" || member?.role !== "admin") return { ok: false, error: "Classroom var piesaistīt tikai klases skolotāji." };
  return { ok: true, userId: user.id };
}

export async function listClassroomCourses(clubId: string): Promise<ActionResult<{ courses: ClassroomCourse[] }>> {
  const teacher = await requireTeacher(clubId);
  if (!teacher.ok) return teacher;
  const token = await getAccessToken(teacher.userId);
  if (!token) return { ok: false, error: SYNC_ERRORS.expired };
  try {
    return { ok: true, data: { courses: await listCourses(token) } };
  } catch (err) {
    console.error("listClassroomCourses", err instanceof Error ? err.message : "unknown");
    return { ok: false, error: SYNC_ERRORS.unavailable };
  }
}

export async function linkClassroomCourse(clubId: string, slug: string, courseId: string): Promise<ActionResult<{ count: number }>> {
  if (!slugSchema.safeParse(slug).success || !isCourseId(courseId)) return { ok: false, error: SYNC_ERRORS.badInput };
  const teacher = await requireTeacher(clubId);
  if (!teacher.ok) return teacher;
  // Kursu ņem no paša skolotāja Google saraksta: svešu kursu ar izdomātu ID piesaistīt nevar.
  const token = await getAccessToken(teacher.userId);
  if (!token) return { ok: false, error: SYNC_ERRORS.expired };
  let courses: ClassroomCourse[];
  try {
    courses = await listCourses(token);
  } catch (err) {
    console.error("linkClassroomCourse", err instanceof Error ? err.message : "unknown");
    return { ok: false, error: SYNC_ERRORS.unavailable };
  }
  const course = courses.find((c) => c.id === courseId);
  if (!course) return { ok: false, error: SYNC_ERRORS.notFound };
  const linked = await linkCourse(clubId, teacher.userId, course.id, course.name);
  if (!linked.ok) return linked;
  const synced = await syncClub(clubId);
  revalidatePath(`/g/${slug}/uzdevumi`);
  if (!synced.ok) return { ok: false, error: synced.error };
  return { ok: true, data: { count: synced.count } };
}

export async function syncClassroomNow(clubId: string, slug: string): Promise<ActionResult<{ count: number }>> {
  if (!slugSchema.safeParse(slug).success) return { ok: false, error: "Nepareiza grupa." };
  const teacher = await requireTeacher(clubId);
  if (!teacher.ok) return teacher;
  if (!syncLimiter(teacher.userId)) return { ok: false, error: "Pārāk bieži. Pagaidi minūti." };
  const res = await syncClub(clubId);
  revalidatePath(`/g/${slug}/uzdevumi`);
  if (!res.ok) return { ok: false, error: res.error };
  return { ok: true, data: { count: res.count } };
}

export async function unlinkClassroom(clubId: string, slug: string): Promise<ActionResult> {
  if (!slugSchema.safeParse(slug).success) return { ok: false, error: "Nepareiza grupa." };
  const teacher = await requireTeacher(clubId);
  if (!teacher.ok) return teacher;
  const res = await unlinkClub(clubId);
  revalidatePath(`/g/${slug}/uzdevumi`);
  return res.ok ? { ok: true } : { ok: false, error: res.error };
}

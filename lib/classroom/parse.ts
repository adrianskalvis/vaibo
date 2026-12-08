// Google Classroom atbilžu pārbaude (BACKLOG punkts 13). Bez server-only, lai to var testēt ar npm run test:unit.
// Lauki pēc https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork
import { z } from "zod";

export const MAX_TITLE = 140;
export const MAX_DESCRIPTION = 4000;
const MAX_LINK = 2000;
const MAX_PAGE_TOKEN = 2048;
const RIGA_TZ = "Europe/Riga";
// Google: dueDate bez dueTime nozīmē 23:59. To lasām kā 23:59 Rīgas laikā.
const DEFAULT_DUE_HOUR = 23;
const DEFAULT_DUE_MINUTE = 59;
const CLASSROOM_LINK_PREFIX = "https://classroom.google.com/";
const FALLBACK_TITLE = "Uzdevums bez nosaukuma";

const COURSE_ID = /^[0-9]{1,30}$/;
const WORK_ID = /^[A-Za-z0-9_-]{1,64}$/;
const PAGE_TOKEN = /^[\x21-\x7e]+$/;

export const isCourseId = (v: unknown): v is string => typeof v === "string" && COURSE_ID.test(v);

export interface ClassroomCourse {
  id: string;
  name: string;
  section: string | null;
}

// Forma, ko gaida vaibo_classroom_upsert (migrācija v22).
export interface ClassroomWorkItem {
  work_id: string;
  title: string;
  description: string | null;
  due_at: string | null;
  link: string | null;
}

const CourseSchema = z.object({
  id: z.string().regex(COURSE_ID),
  name: z.string().optional(),
  section: z.string().optional(),
  courseState: z.string().optional(),
});

const DateSchema = z.object({
  year: z.number().int().min(1).max(9999),
  month: z.number().int().min(1).max(12),
  day: z.number().int().min(1).max(31),
});

// Google JSON izlaiž nulles laukus: {} ir 00:00 UTC.
const TimeSchema = z.object({
  hours: z.number().int().min(0).max(24).optional(),
  minutes: z.number().int().min(0).max(59).optional(),
});

const CourseWorkSchema = z.object({
  id: z.string().regex(WORK_ID),
  title: z.string().optional(),
  description: z.string().optional(),
  state: z.string().optional(),
  alternateLink: z.string().optional(),
  dueDate: z.unknown().optional(),
  dueTime: z.unknown().optional(),
});

const TokenResponseSchema = z.object({
  access_token: z.string().regex(PAGE_TOKEN).max(4096),
  expires_in: z.number().int().positive().max(86_400),
  scope: z.string().max(2000).optional(),
  refresh_token: z.string().regex(PAGE_TOKEN).max(4096).optional(),
});

export type GoogleTokenResponse = z.infer<typeof TokenResponseSchema>;

// Bez vadības, neredzamajām un teksta virziena zīmēm. Aprakstā paliek rindu pārnesumi un tabulācija, nosaukumā tās kļūst par atstarpi.
const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u061c\u200b-\u200f\u2028-\u202e\u2066-\u2069\ufeff]/g;

function clip(v: string | undefined, max: number, keepBreaks: boolean): string {
  const text = keepBreaks ? (v ?? "") : (v ?? "").replace(/[\t\n\r]+/g, " ");
  const plain = text.replace(HIDDEN, "").trim();
  return [...plain].slice(0, max).join("").trim();
}

// Kursa nosaukums vienā rindā, līdz 140 zīmēm. Tukšs, ja nekas nepaliek.
export const cleanCourseName = (v: string | undefined): string => clip(v, MAX_TITLE, false);

function listOf(json: unknown, key: string): unknown[] {
  if (!json || typeof json !== "object") return [];
  const list = (json as Record<string, unknown>)[key];
  return Array.isArray(list) ? list : [];
}

export function parseNextPageToken(json: unknown): string | null {
  if (!json || typeof json !== "object") return null;
  const token = (json as { nextPageToken?: unknown }).nextPageToken;
  if (typeof token !== "string" || token.length > MAX_PAGE_TOKEN || !PAGE_TOKEN.test(token)) return null;
  return token;
}

export function parseCourses(json: unknown): ClassroomCourse[] {
  return listOf(json, "courses").flatMap((raw) => {
    const parsed = CourseSchema.safeParse(raw);
    if (!parsed.success || parsed.data.courseState !== "ACTIVE") return [];
    const { id, name, section } = parsed.data;
    const cleanSection = clip(section, MAX_TITLE, false);
    return [{ id, name: cleanCourseName(name) || `Kurss ${id}`, section: cleanSection || null }];
  });
}

// Rīgas laika nobīde no UTC (minūtēs) konkrētā brīdī, ar ziemas un vasaras laiku.
const rigaParts = new Intl.DateTimeFormat("en-US", {
  timeZone: RIGA_TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
});

function rigaOffsetMs(utcMs: number): number {
  const parts = Object.fromEntries(rigaParts.formatToParts(new Date(utcMs)).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute));
  return asUtc - Math.floor(utcMs / 60_000) * 60_000;
}

// Rīgas sienas pulksteņa laiks uz UTC. Otrā pārbaude laboj gadījumu, kad nobīde mainās starp minējumu un rezultātu.
export function rigaWallTimeToUtc(year: number, month: number, day: number, hour: number, minute: number): Date {
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  const first = wall - rigaOffsetMs(wall);
  return new Date(wall - rigaOffsetMs(first));
}

function isRealDate({ year, month, day }: z.infer<typeof DateSchema>): boolean {
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

// dueDate un dueTime ir UTC. Ja dueTime nav, termiņš ir 23:59 Rīgas laikā tajā datumā.
export function dueAtIso(dueDate: unknown, dueTime: unknown): string | null {
  const date = DateSchema.safeParse(dueDate);
  if (!date.success || !isRealDate(date.data)) return null;
  const { year, month, day } = date.data;
  if (dueTime === undefined || dueTime === null) {
    return rigaWallTimeToUtc(year, month, day, DEFAULT_DUE_HOUR, DEFAULT_DUE_MINUTE).toISOString();
  }
  const time = TimeSchema.safeParse(dueTime);
  if (!time.success) return null;
  return new Date(Date.UTC(year, month - 1, day, time.data.hours ?? 0, time.data.minutes ?? 0)).toISOString();
}

function classroomLink(v: string | undefined): string | null {
  if (!v || v.length > MAX_LINK || !v.startsWith(CLASSROOM_LINK_PREFIX) || /\s/.test(v)) return null;
  return v;
}

export function parseCourseWork(json: unknown): ClassroomWorkItem[] {
  const seen = new Set<string>();
  return listOf(json, "courseWork").flatMap((raw) => {
    const parsed = CourseWorkSchema.safeParse(raw);
    if (!parsed.success || parsed.data.state !== "PUBLISHED" || seen.has(parsed.data.id)) return [];
    const work = parsed.data;
    seen.add(work.id);
    return [
      {
        work_id: work.id,
        title: clip(work.title, MAX_TITLE, false) || FALLBACK_TITLE,
        description: clip(work.description, MAX_DESCRIPTION, true) || null,
        due_at: dueAtIso(work.dueDate, work.dueTime),
        link: classroomLink(work.alternateLink),
      },
    ];
  });
}

// Google token galapunkta atbilde (https://developers.google.com/identity/protocols/oauth2/web-server#offline).
export function parseTokenResponse(json: unknown): GoogleTokenResponse | null {
  const parsed = TokenResponseSchema.safeParse(json);
  return parsed.success ? parsed.data : null;
}

// Google kļūdas kods (piemēram invalid_grant) žurnālam. Citu atbildes tekstu nedrukā.
export function parseOAuthErrorCode(json: unknown): string {
  const code = json && typeof json === "object" ? (json as { error?: unknown }).error : undefined;
  return typeof code === "string" && /^[a-z_]{1,40}$/.test(code) ? code : "unknown";
}

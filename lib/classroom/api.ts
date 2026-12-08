// Google Classroom API v1 klients (BACKLOG punkts 13). Tikai lasīšana, tikai classroom.googleapis.com.
// courses.list: https://developers.google.com/workspace/classroom/reference/rest/v1/courses/list
// courseWork.list: https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork/list
import "server-only";
import { isClassroomMock, MOCK_COURSES_RESPONSE, mockCourseWorkResponse } from "./fixtures";
import {
  isCourseId,
  parseCourses,
  parseCourseWork,
  parseNextPageToken,
  type ClassroomCourse,
  type ClassroomWorkItem,
} from "./parse";

const HOST = "https://classroom.googleapis.com";
const TIMEOUT_MS = 10_000;
const MAX_PAGES = 10;
const PAGE_SIZE = "100";
const ACCESS_TOKEN = /^[\x21-\x7e]{1,4096}$/;

export type FetchImpl = typeof fetch;

// HTTP statuss paliek, lai sync.ts var izvēlēties ziņu. Ziņā nav ne tokena, ne atbildes teksta.
export class ClassroomApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ClassroomApiError";
  }
}

async function getJson(path: string, params: URLSearchParams, accessToken: string, fetchImpl: FetchImpl): Promise<unknown> {
  const url = new URL(path, HOST);
  url.search = params.toString();
  if (url.origin !== HOST) throw new ClassroomApiError(0, "Classroom: neatļauta adrese");
  const res = await fetchImpl(url, {
    headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new ClassroomApiError(res.status, `Classroom ${path} HTTP ${res.status}`);
  const text = await res.text();
  return text ? JSON.parse(text) : {};
}

// Iet cauri lapām, līdz nav nextPageToken vai sasniegtas 10 lapas.
async function collectPages<T>(
  path: string,
  baseParams: Record<string, string>,
  accessToken: string,
  fetchImpl: FetchImpl,
  parse: (json: unknown) => T[],
): Promise<T[]> {
  if (!ACCESS_TOKEN.test(accessToken)) throw new ClassroomApiError(401, "Classroom: nav derīgas piekļuves");
  const pages: T[][] = [];
  let pageToken: string | null = null;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const params = new URLSearchParams(pageToken ? { ...baseParams, pageToken } : baseParams);
    const json = await getJson(path, params, accessToken, fetchImpl);
    pages.push(parse(json));
    const next = parseNextPageToken(json);
    if (!next || next === pageToken) break;
    pageToken = next;
  }
  return pages.flat();
}

// Ieraksts, kas parādās divās lapās, paliek vienreiz. Citādi upsert vienā izsaukumā trāpītu vienai rindai divreiz.
function uniqueBy<T>(items: readonly T[], key: (item: T) => string): T[] {
  const firstIndex = new Map<string, number>();
  items.forEach((item, i) => {
    if (!firstIndex.has(key(item))) firstIndex.set(key(item), i);
  });
  return items.filter((item, i) => firstIndex.get(key(item)) === i);
}

// Kursi, kuros lietotājs ir skolotājs un kas ir aktīvi.
export async function listCourses(accessToken: string, fetchImpl: FetchImpl = fetch): Promise<ClassroomCourse[]> {
  if (isClassroomMock()) return parseCourses(MOCK_COURSES_RESPONSE);
  const courses = await collectPages(
    "/v1/courses",
    { teacherId: "me", courseStates: "ACTIVE", pageSize: PAGE_SIZE },
    accessToken,
    fetchImpl,
    parseCourses,
  );
  return uniqueBy(courses, (c) => c.id);
}

// Publicētie kursa uzdevumi. courseId ir tikai cipari, lai tas nevar mainīt ceļu.
export async function listCourseWork(
  accessToken: string,
  courseId: string,
  fetchImpl: FetchImpl = fetch,
): Promise<ClassroomWorkItem[]> {
  if (!isCourseId(courseId)) throw new ClassroomApiError(400, "Classroom: nederīgs kursa ID");
  if (isClassroomMock()) return parseCourseWork(mockCourseWorkResponse(courseId));
  const items = await collectPages(
    `/v1/courses/${courseId}/courseWork`,
    { courseWorkStates: "PUBLISHED", pageSize: PAGE_SIZE },
    accessToken,
    fetchImpl,
    parseCourseWork,
  );
  return uniqueBy(items, (w) => w.work_id);
}

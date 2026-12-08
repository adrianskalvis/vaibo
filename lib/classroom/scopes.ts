// Google Classroom OAuth tvērumi (BACKLOG punkts 13). Bez server-only: tos lieto arī pārlūka linkIdentity poga.
// courseWork.list pieņem tikai classroom.coursework.*: https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork/list
// Konsoles tvērumi classroom.student-submissions.* ir atsevišķi tvērumi, kurus courseWork.list sarakstā nav.

const BASE = "https://www.googleapis.com/auth/";

// courses.list: https://developers.google.com/workspace/classroom/reference/rest/v1/courses/list
export const SCOPE_COURSES_READONLY = `${BASE}classroom.courses.readonly`;
// Skolotājs lasa savu kursu uzdevumus.
export const SCOPE_COURSEWORK_TEACHER = `${BASE}classroom.coursework.students.readonly`;
// Skolēns lasa savus uzdevumus.
export const SCOPE_COURSEWORK_STUDENT = `${BASE}classroom.coursework.me.readonly`;

export const TEACHER_SCOPES = [SCOPE_COURSES_READONLY, SCOPE_COURSEWORK_TEACHER] as const;
export const STUDENT_SCOPES = [SCOPE_COURSES_READONLY, SCOPE_COURSEWORK_STUDENT] as const;

// Supabase linkIdentity options.scopes gaida tvērumus, atdalītus ar atstarpi.
export const toScopeParam = (scopes: readonly string[]): string => scopes.join(" ");

// Google piekļuve ar ilgu derīgumu: refresh_token nāk tikai ar access_type=offline un prompt=consent.
export const GOOGLE_OFFLINE_PARAMS = { access_type: "offline", prompt: "consent" } as const;

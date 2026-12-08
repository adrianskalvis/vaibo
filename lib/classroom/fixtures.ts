// Classroom maketa atbildes Google formātā (BACKLOG punkts 13). Tās iet caur to pašu parse.ts kā īstās atbildes.
// Ieslēdz ar CLASSROOM_MOCK=1. Produkcijā (NODE_ENV=production) makets nav aktīvs nekad.

export const MOCK_ACCESS_TOKEN = "mock-token";
export const MOCK_COURSE_ID = "700000000001";

export const isClassroomMock = (): boolean => process.env.CLASSROOM_MOCK === "1" && process.env.NODE_ENV !== "production";

export const MOCK_COURSES_RESPONSE = {
  courses: [
    {
      id: MOCK_COURSE_ID,
      name: "Programmēšana 2. kurss",
      section: "2PT",
      courseState: "ACTIVE",
      alternateLink: "https://classroom.google.com/c/NzAwMDAwMDAwMDAx",
    },
    {
      id: "700000000002",
      name: "Datubāzes",
      courseState: "ACTIVE",
      alternateLink: "https://classroom.google.com/c/NzAwMDAwMDAwMDAy",
    },
  ],
} as const;

const COURSE_WORK_RESPONSES: Readonly<Record<string, unknown>> = {
  [MOCK_COURSE_ID]: {
    courseWork: [
      {
        courseId: MOCK_COURSE_ID,
        id: "710000000001",
        title: "Kalkulators ar funkcijām",
        description: "Uzraksti kalkulatoru, kas saskaita, atņem, reizina un dala.\nKodu iesniedz GitHub saitē.",
        state: "PUBLISHED",
        alternateLink: "https://classroom.google.com/c/NzAwMDAwMDAwMDAx/a/NzEwMDAwMDAwMDAx/details",
        workType: "ASSIGNMENT",
        dueDate: { year: 2026, month: 12, day: 15 },
        dueTime: { hours: 21, minutes: 59 },
      },
      {
        courseId: MOCK_COURSE_ID,
        id: "710000000002",
        title: "Masīvi un cikli",
        description: "Atrisini 5 uzdevumus par masīviem.",
        state: "PUBLISHED",
        alternateLink: "https://classroom.google.com/c/NzAwMDAwMDAwMDAx/a/NzEwMDAwMDAwMDAy/details",
        workType: "ASSIGNMENT",
        dueDate: { year: 2026, month: 12, day: 22 },
        dueTime: { hours: 8 },
      },
      {
        courseId: MOCK_COURSE_ID,
        id: "710000000003",
        title: "Pārdomas par semestri",
        state: "PUBLISHED",
        alternateLink: "https://classroom.google.com/c/NzAwMDAwMDAwMDAx/a/NzEwMDAwMDAwMDAz/details",
        workType: "ASSIGNMENT",
      },
    ],
  },
  "700000000002": { courseWork: [] },
};

export const mockCourseWorkResponse = (courseId: string): unknown => COURSE_WORK_RESPONSES[courseId] ?? {};

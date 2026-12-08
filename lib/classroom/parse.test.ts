// Vienību testi Google Classroom atbilžu pārbaudei. Palaišana: npm run test:unit.
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dueAtIso,
  isCourseId,
  MAX_DESCRIPTION,
  MAX_TITLE,
  parseCourses,
  parseCourseWork,
  parseNextPageToken,
  parseOAuthErrorCode,
  parseTokenResponse,
} from "./parse";
import { MOCK_COURSES_RESPONSE, mockCourseWorkResponse } from "./fixtures";
import { STUDENT_SCOPES, TEACHER_SCOPES, toScopeParam } from "./scopes";

const LINK = "https://classroom.google.com/c/NzAwMDAwMDAwMDAx/a/NzEwMDAwMDAwMDAx/details";

const work = (over: Record<string, unknown> = {}) => ({
  id: "710000000001",
  title: "Kalkulators",
  description: "Apraksts",
  state: "PUBLISHED",
  alternateLink: LINK,
  dueDate: { year: 2026, month: 12, day: 15 },
  dueTime: { hours: 21, minutes: 59 },
  ...over,
});

const one = (over: Record<string, unknown> = {}) => parseCourseWork({ courseWork: [work(over)] })[0];

test("dueDate un dueTime ir UTC", () => {
  assert.equal(one().due_at, "2026-12-15T21:59:00.000Z");
});

test("dueTime bez minūtēm vai stundām: trūkstošais ir 0", () => {
  assert.equal(one({ dueTime: { hours: 8 } }).due_at, "2026-12-15T08:00:00.000Z");
  assert.equal(one({ dueTime: { minutes: 30 } }).due_at, "2026-12-15T00:30:00.000Z");
  assert.equal(one({ dueTime: {} }).due_at, "2026-12-15T00:00:00.000Z");
});

test("bez dueTime: 23:59 Rīgas laikā, ziemā UTC+2", () => {
  assert.equal(one({ dueTime: undefined }).due_at, "2026-12-15T21:59:00.000Z");
  assert.equal(dueAtIso({ year: 2026, month: 3, day: 28 }, undefined), "2026-03-28T21:59:00.000Z");
});

test("bez dueTime: 23:59 Rīgas laikā, vasarā UTC+3", () => {
  assert.equal(one({ dueDate: { year: 2026, month: 7, day: 1 }, dueTime: undefined }).due_at, "2026-07-01T20:59:00.000Z");
  // Pārejas dienas: 29.03. jau vasaras laiks, 25.10. jau ziemas laiks.
  assert.equal(dueAtIso({ year: 2026, month: 3, day: 29 }, undefined), "2026-03-29T20:59:00.000Z");
  assert.equal(dueAtIso({ year: 2026, month: 10, day: 24 }, undefined), "2026-10-24T20:59:00.000Z");
  assert.equal(dueAtIso({ year: 2026, month: 10, day: 25 }, undefined), "2026-10-25T21:59:00.000Z");
});

test("bez dueDate vai ar nederīgu datumu termiņa nav", () => {
  assert.equal(one({ dueDate: undefined, dueTime: undefined }).due_at, null);
  assert.equal(one({ dueDate: undefined }).due_at, null);
  assert.equal(one({ dueDate: { year: 2026, month: 2, day: 30 } }).due_at, null);
  assert.equal(one({ dueDate: { year: 0, month: 5, day: 1 } }).due_at, null);
  assert.equal(one({ dueTime: { hours: 25 } }).due_at, null);
});

test("tikai PUBLISHED: melnraksti, dzēstie un bez stāvokļa tiek izlaisti", () => {
  const items = parseCourseWork({
    courseWork: [work({ id: "1", state: "DRAFT" }), work({ id: "2", state: "DELETED" }), work({ id: "3", state: undefined }), work({ id: "4" })],
  });
  assert.deepEqual(items.map((i) => i.work_id), ["4"]);
});

test("saite tikai uz https://classroom.google.com/", () => {
  assert.equal(one().link, LINK);
  for (const bad of ["http://classroom.google.com/c/1", "https://classroom.google.com.evil.lv/c/1", "javascript:alert(1)", "https://evil.lv/https://classroom.google.com/", "https://classroom.google.com/c 1"]) {
    assert.equal(one({ alternateLink: bad }).link, null, bad);
  }
  assert.equal(one({ alternateLink: undefined }).link, null);
});

test("nosaukums līdz 140 zīmēm, apraksts līdz 4000, bez vadības zīmēm", () => {
  const item = one({ title: "ā".repeat(300), description: "x".repeat(5000) });
  assert.equal([...item.title].length, MAX_TITLE);
  assert.equal(item.description?.length, MAX_DESCRIPTION);
  assert.equal(one({ title: "a\u202eb\u0000c" }).title, "abc");
  assert.equal(one({ description: "rinda 1\nrinda 2\u200b" }).description, "rinda 1\nrinda 2");
  assert.equal(one({ title: "  " }).title, "Uzdevums bez nosaukuma");
  assert.equal(one({ description: undefined }).description, null);
});

test("bojāti ieraksti un dublikāti tiek izmesti", () => {
  const items = parseCourseWork({ courseWork: [work(), work(), work({ id: "../x" }), work({ id: 7 }), null, "x"] });
  assert.equal(items.length, 1);
  assert.deepEqual(parseCourseWork(null), []);
  assert.deepEqual(parseCourseWork({ courseWork: "nav saraksts" }), []);
});

test("nextPageToken: virkne vai null", () => {
  assert.equal(parseNextPageToken({ nextPageToken: "Cg0IARIJCLGH4dPGrQI" }), "Cg0IARIJCLGH4dPGrQI");
  assert.equal(parseNextPageToken({ nextPageToken: "" }), null);
  assert.equal(parseNextPageToken({ nextPageToken: "a b" }), null);
  assert.equal(parseNextPageToken({ nextPageToken: "x".repeat(3000) }), null);
  assert.equal(parseNextPageToken({}), null);
  assert.equal(parseNextPageToken(null), null);
});

test("kursi: tikai ACTIVE, ID tikai cipari", () => {
  const courses = parseCourses({
    courses: [
      { id: "1", name: "Aktīvs", section: "2PT", courseState: "ACTIVE" },
      { id: "2", name: "Arhīvs", courseState: "ARCHIVED" },
      { id: "abc", name: "Slikts ID", courseState: "ACTIVE" },
      { id: "3", courseState: "ACTIVE" },
    ],
  });
  assert.deepEqual(courses, [
    { id: "1", name: "Aktīvs", section: "2PT" },
    { id: "3", name: "Kurss 3", section: null },
  ]);
  assert.ok(isCourseId("700000000001"));
  assert.ok(!isCourseId("1/../2"));
  assert.ok(!isCourseId("1".repeat(31)));
});

test("makets: 2 kursi, 3 uzdevumi pirmajam, viens bez termiņa", () => {
  assert.deepEqual(parseCourses(MOCK_COURSES_RESPONSE).map((c) => c.name), ["Programmēšana 2. kurss", "Datubāzes"]);
  const items = parseCourseWork(mockCourseWorkResponse("700000000001"));
  assert.equal(items.length, 3);
  assert.equal(items.filter((i) => i.due_at === null).length, 1);
  assert.ok(items.every((i) => i.link?.startsWith("https://classroom.google.com/")));
  assert.deepEqual(parseCourseWork(mockCourseWorkResponse("700000000002")), []);
});

test("Google token atbilde un kļūdas kods", () => {
  assert.deepEqual(parseTokenResponse({ access_token: "ya29.a", expires_in: 3599, scope: "s", token_type: "Bearer" }), {
    access_token: "ya29.a",
    expires_in: 3599,
    scope: "s",
  });
  assert.equal(parseTokenResponse({ access_token: "", expires_in: 3599 }), null);
  assert.equal(parseTokenResponse({ access_token: "a", expires_in: -1 }), null);
  assert.equal(parseOAuthErrorCode({ error: "invalid_grant", error_description: "Token has been expired or revoked." }), "invalid_grant");
  assert.equal(parseOAuthErrorCode({ error: "ya29.secret-looking value" }), "unknown");
});

test("tvērumi: classroom.coursework.*, ko pieņem courseWork.list", () => {
  assert.equal(
    toScopeParam(TEACHER_SCOPES),
    "https://www.googleapis.com/auth/classroom.courses.readonly https://www.googleapis.com/auth/classroom.coursework.students.readonly",
  );
  assert.ok(STUDENT_SCOPES.includes("https://www.googleapis.com/auth/classroom.coursework.me.readonly"));
});

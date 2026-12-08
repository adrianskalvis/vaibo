import { test } from "node:test";
import assert from "node:assert/strict";
import { dueLabel, rigaLocalToUtc, utcToRigaLocal } from "./time";
import { assignmentStatus, compareByDue, submittedLate } from "./status";

test("converts Riga winter time to UTC (UTC+2)", () => {
  assert.equal(rigaLocalToUtc("2026-12-10T23:59"), "2026-12-10T21:59:00.000Z");
});

test("converts Riga summer time to UTC (UTC+3)", () => {
  assert.equal(rigaLocalToUtc("2026-07-01T12:00"), "2026-07-01T09:00:00.000Z");
});

test("rejects malformed and impossible dates", () => {
  assert.equal(rigaLocalToUtc("2026-02-30T10:00"), null);
  assert.equal(rigaLocalToUtc("10.12.2026 23:59"), null);
  assert.equal(rigaLocalToUtc("2026-12-10T24:00"), null);
});

test("round-trips UTC to the datetime-local value", () => {
  assert.equal(utcToRigaLocal("2026-12-10T21:59:00.000Z"), "2026-12-10T23:59");
  assert.equal(utcToRigaLocal("2026-07-01T09:00:00.000Z"), "2026-07-01T12:00");
});

test("labels due dates relative to the Riga day", () => {
  const now = new Date("2026-12-08T20:00:00.000Z"); // 22:00 Rīgā
  assert.equal(dueLabel("2026-12-08T21:30:00.000Z", now), "šodien 23:30");
  assert.equal(dueLabel("2026-12-09T08:00:00.000Z", now), "rīt 10:00");
  assert.equal(dueLabel("2026-12-07T07:00:00.000Z", now), "vakar 09:00");
  // 22:30 UTC jau ir nākamā diena Rīgā.
  assert.equal(dueLabel("2026-12-08T22:30:00.000Z", now), "rīt 00:30");
});

test("derives all four statuses", () => {
  const now = new Date("2026-12-08T12:00:00.000Z");
  const past = "2026-12-07T12:00:00.000Z";
  const future = "2026-12-09T12:00:00.000Z";
  assert.equal(assignmentStatus(future, null, now), "not_started");
  assert.equal(assignmentStatus(null, null, now), "not_started");
  assert.equal(assignmentStatus(past, null, now), "late");
  assert.equal(assignmentStatus(past, { submitted_at: now.toISOString(), graded_at: null }, now), "submitted");
  assert.equal(assignmentStatus(past, { submitted_at: past, graded_at: now.toISOString() }, now), "graded");
});

test("sorts by nearest due date with undated last", () => {
  const rows = [
    { id: "c", due_at: null, created_at: "2026-12-01T00:00:00Z" },
    { id: "b", due_at: "2026-12-12T00:00:00Z", created_at: "2026-12-01T00:00:00Z" },
    { id: "a", due_at: "2026-12-10T00:00:00Z", created_at: "2026-12-01T00:00:00Z" },
    { id: "d", due_at: null, created_at: "2026-12-05T00:00:00Z" },
  ];
  assert.deepEqual([...rows].sort(compareByDue).map((r) => r.id), ["a", "b", "d", "c"]);
});

test("flags submissions after the deadline", () => {
  assert.equal(submittedLate("2026-12-08T10:00:00Z", "2026-12-08T11:00:00Z"), true);
  assert.equal(submittedLate("2026-12-08T10:00:00Z", "2026-12-08T09:00:00Z"), false);
  assert.equal(submittedLate(null, "2026-12-08T09:00:00Z"), false);
});

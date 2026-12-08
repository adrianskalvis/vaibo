import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import path from "node:path";
import { MASCOT_FILES, MASCOT_MAX_PX, MASCOT_MIN_PX, isMascotMood, mascotSize } from "./mascot";

test("every mood points to an existing file in public/vaibins", () => {
  for (const file of Object.values(MASCOT_FILES)) {
    assert.ok(existsSync(path.join(process.cwd(), "public", "vaibins", file)), file);
  }
});

test("there are exactly 6 approved moods", () => {
  assert.equal(Object.keys(MASCOT_FILES).length, 6);
});

test("size is clamped to 96..200 px", () => {
  assert.equal(mascotSize(40), MASCOT_MIN_PX);
  assert.equal(mascotSize(500), MASCOT_MAX_PX);
  assert.equal(mascotSize(128), 128);
  assert.equal(mascotSize(Number.NaN), MASCOT_MIN_PX);
});

test("isMascotMood rejects unknown and inherited keys", () => {
  assert.equal(isMascotMood("ups"), true);
  assert.equal(isMascotMood("toString"), false);
  assert.equal(isMascotMood("putns"), false);
  assert.equal(isMascotMood(undefined), false);
});

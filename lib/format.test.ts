import { test } from "node:test";
import assert from "node:assert/strict";
import { formatUntilDate } from "./format";

test("formatUntilDate: mēnesis datīvā", () => {
  assert.equal(formatUntilDate("2027-01-13T10:00:00Z"), "13. janvārim");
  assert.equal(formatUntilDate("2027-03-01T10:00:00Z"), "1. martam");
});

test("formatUntilDate: Rīgas laikā, pusnakts UTC ir jau nākamā diena", () => {
  assert.equal(formatUntilDate("2027-05-31T22:30:00Z"), "1. jūnijam");
});

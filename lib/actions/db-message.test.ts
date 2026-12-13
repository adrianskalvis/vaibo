import { test } from "node:test";
import assert from "node:assert/strict";
import { DB_FALLBACK, userDbMessage } from "./db-message";

test("rāda latvisku tekstu bez garumzīmēm", () => {
  assert.equal(userDbMessage("Vispirms iecel citu administratoru"), "Vispirms iecel citu administratoru");
});

test("rāda latvisku tekstu ar garumzīmēm", () => {
  assert.equal(userDbMessage("No galvenās grupas iziet nevar"), "No galvenās grupas iziet nevar");
});

test("slēpj Postgres kļūdu angliski", () => {
  assert.equal(userDbMessage('new row violates row-level security policy for table "clubs"'), DB_FALLBACK);
});

test("slēpj garu tekstu ar garumzīmēm", () => {
  assert.equal(userDbMessage("ā".repeat(130)), DB_FALLBACK);
  assert.equal(userDbMessage("ā".repeat(130), 160), "ā".repeat(130));
});

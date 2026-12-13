import { test } from "node:test";
import assert from "node:assert/strict";
import { planGc, REMOVE_BATCH } from "./gc-plan";

test("faila rinda dod gan rindas dzēšanu, gan objektu spainī attachments", () => {
  const plan = planGc([{ id: "a1", path: "c/u/1.png", reason: "unlinked" }], []);
  assert.deepEqual(plan.attachmentIds, ["a1"]);
  assert.deepEqual(plan.removals, [{ bucket: "attachments", names: ["c/u/1.png"] }]);
});

test("objekts, kas ir abos sarakstos, tiek dzēsts vienreiz", () => {
  const plan = planGc(
    [{ id: "a1", path: "c/u/1.png", reason: "deleted_message" }],
    [{ bucket: "attachments", name: "c/u/1.png" }, { bucket: "avatars", name: "u/x.webp" }],
  );
  assert.deepEqual(plan.removals, [
    { bucket: "attachments", names: ["c/u/1.png"] },
    { bucket: "avatars", names: ["u/x.webp"] },
  ]);
});

test("svešs spainis netiek aiztikts", () => {
  const plan = planGc([], [{ bucket: "backups", name: "dump.sql" }]);
  assert.deepEqual(plan.removals, []);
  assert.deepEqual(plan.skipped, [{ bucket: "backups", name: "dump.sql" }]);
});

test("objektus dala pa REMOVE_BATCH", () => {
  const orphans = Array.from({ length: REMOVE_BATCH * 2 + 1 }, (_, i) => ({ bucket: "avatars", name: `u/${i}.webp` }));
  const plan = planGc([], orphans);
  assert.deepEqual(plan.removals.map((r) => r.names.length), [REMOVE_BATCH, REMOVE_BATCH, 1]);
});

test("tukša ievade dod tukšu plānu", () => {
  assert.deepEqual(planGc([], []), { attachmentIds: [], removals: [], skipped: [] });
});

test("compilo-sql bāreņa kopija tiek dzēsta savā spainī", () => {
  const plan = planGc([], [{ bucket: "compilo-sql", name: "u/main.tar.gz" }]);
  assert.deepEqual(plan.removals, [{ bucket: "compilo-sql", names: ["u/main.tar.gz"] }]);
  assert.deepEqual(plan.skipped, []);
});

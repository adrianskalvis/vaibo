import { test } from "node:test";
import assert from "node:assert/strict";
import { addSlot, DEFAULT_DB_STATE, mergeRemoteSlots, nextFreeSlot, normalizeDbState, removeSlot, slotKey } from "./sql-databases";

test("datubāzes: galvenās atslēga ir īpašnieks, lai vecie dati paliek", () => {
  assert.equal(slotKey("u1", "main"), "u1");
  assert.equal(slotKey("u1", "db2"), "u1:db2");
});

test("datubāzes: bojāts saraksts kļūst par galveno", () => {
  assert.deepEqual(normalizeDbState(null), DEFAULT_DB_STATE);
  assert.deepEqual(normalizeDbState({ slots: ["db9", "db3", "db3"], active: "db9" }), { slots: ["main", "db3"], active: "main" });
});

test("datubāzes: ne vairāk kā 3, jaunā kļūst aktīva", () => {
  const two = addSlot(DEFAULT_DB_STATE);
  assert.deepEqual(two, { slots: ["main", "db2"], active: "db2" });
  const three = addSlot(two);
  assert.equal(three.active, "db3");
  assert.equal(nextFreeSlot(three), null);
  assert.deepEqual(addSlot(three), three);
});

test("datubāzes: galveno nevar izdzēst, dzēstās vietā aktīva ir galvenā", () => {
  const state = { slots: ["main", "db2"] as const, active: "db2" as const };
  assert.deepEqual(removeSlot({ ...state, slots: [...state.slots] }, "main").slots, ["main", "db2"]);
  assert.deepEqual(removeSlot({ ...state, slots: [...state.slots] }, "db2"), { slots: ["main"], active: "main" });
});

test("datubāzes: citā datorā mākoņa faili papildina sarakstu", () => {
  assert.deepEqual(mergeRemoteSlots(DEFAULT_DB_STATE, ["db3.tar.gz", "main.tar.gz", "x.tar.gz"]), { slots: ["main", "db3"], active: "main" });
});

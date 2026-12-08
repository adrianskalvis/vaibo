import { test } from "node:test";
import assert from "node:assert/strict";
import { COMPARE_ROWS, canRegister, fileFits, ticketsFor, yearlySavingCents } from "./perks";

test("fileFits: 10 MB bez Vaibo+, 50 MB ar", () => {
  assert.equal(fileFits(10, false), true);
  assert.equal(fileFits(11, false), false);
  assert.equal(fileFits(50, true), true);
  assert.equal(fileFits(51, true), false);
  assert.equal(fileFits(0, true), false);
});

test("canRegister: Vaibo+ var pieteikties 24 h pirms visiem", () => {
  assert.equal(canRegister(0, false), true);
  assert.equal(canRegister(1, false), false);
  assert.equal(canRegister(24, true), true);
  assert.equal(canRegister(25, true), false);
});

test("ticketsFor: Vaibo+ dod 2 biļetes par vienu pieteikšanos", () => {
  assert.equal(ticketsFor(1, false), 1);
  assert.equal(ticketsFor(3, true), 6);
  assert.equal(ticketsFor(-2, true), 0);
});

test("yearlySavingCents: 12 x 2,99 € pret 24,99 € ir 10,89 €", () => {
  assert.equal(yearlySavingCents(299, 2499), 1089);
  assert.equal(yearlySavingCents(100, 5000), 0);
});

test("salīdzinājuma tabulā katrai rindai Vaibo+ nav sliktāks", () => {
  for (const row of COMPARE_ROWS) assert.notEqual(row.plus, false, row.label);
});

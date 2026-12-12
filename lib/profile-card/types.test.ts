import { test } from "node:test";
import assert from "node:assert/strict";
import { CARD_WIDTH, isPlainClick, joinedLabel, pickBadges, placeCard, roleLabel } from "./types";

const VIEWPORT = { width: 1440, height: 900 };

test("pickBadges puts holo first, then rare, then earliest common", () => {
  const owned = [
    { slug: "a", name: "A", rarity: "parasta" as const },
    { slug: "b", name: "B", rarity: "reta" as const },
    { slug: "c", name: "C", rarity: "holo" as const },
    { slug: "d", name: "D", rarity: "parasta" as const },
    { slug: "e", name: "E", rarity: "parasta" as const },
  ];
  assert.deepEqual(
    pickBadges(owned).map((s) => s.slug),
    ["c", "b", "a", "d"],
  );
});

test("pickBadges does not change the input order", () => {
  const owned = [
    { slug: "a", name: "A", rarity: "parasta" as const },
    { slug: "b", name: "B", rarity: "holo" as const },
  ];
  pickBadges(owned);
  assert.equal(owned[0].slug, "a");
});

test("roleLabel names captains, teachers, members and students", () => {
  assert.equal(roleLabel({ name: "G", role: "admin", isClass: false }), "Kapteinis");
  assert.equal(roleLabel({ name: "K", role: "admin", isClass: true }), "Skolotājs");
  assert.equal(roleLabel({ name: "G", role: "member", isClass: false }), "Biedrs");
  assert.equal(roleLabel({ name: "K", role: "member", isClass: true }), "Skolēns");
  assert.equal(roleLabel({ name: "G", role: null, isClass: false }), null);
  assert.equal(roleLabel(null), null);
});

test("isPlainClick lets modifier and middle clicks open the full page", () => {
  const base = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
  assert.equal(isPlainClick(base), true);
  assert.equal(isPlainClick({ ...base, metaKey: true }), false);
  assert.equal(isPlainClick({ ...base, ctrlKey: true }), false);
  assert.equal(isPlainClick({ ...base, button: 1 }), false);
});

test("placeCard opens to the right of the anchor when it fits", () => {
  const pos = placeCard({ top: 100, left: 200, right: 260, bottom: 120 }, VIEWPORT, 400);
  assert.deepEqual(pos, { top: 100, left: 268 });
});

test("placeCard flips to the left near the right edge (members list)", () => {
  const pos = placeCard({ top: 100, left: 1220, right: 1420, bottom: 144 }, VIEWPORT, 400);
  assert.equal(pos.left, 1220 - 8 - CARD_WIDTH);
});

test("placeCard keeps the card inside the viewport at the bottom", () => {
  const pos = placeCard({ top: 850, left: 200, right: 260, bottom: 870 }, VIEWPORT, 400);
  assert.equal(pos.top, 900 - 12 - 400);
});

test("placeCard keeps the card inside a narrow viewport", () => {
  const pos = placeCard({ top: 10, left: 5, right: 300, bottom: 30 }, { width: 340, height: 600 }, 300);
  assert.ok(pos.left >= 12);
  assert.ok(pos.top >= 12);
});

test("joinedLabel uses Riga time and the genitive month", () => {
  assert.equal(joinedLabel("2026-11-30T23:30:00Z"), "Vaibo kopš 2026. gada decembra");
  assert.equal(joinedLabel("2026-03-05T10:00:00Z"), "Vaibo kopš 2026. gada marta");
});

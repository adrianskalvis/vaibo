// Vienību testi emoji meklēšanai un ":nosaukums" atpazīšanai. Palaišana: npm run test:unit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { emojiForShortcode, insertAt, loadEmoji, replaceShortcodes, searchEmoji, shortcodeToken } from "./index";

test("datu kopā ir visas 9 kategorijas un nav ādas toņu komponentu", async () => {
  const list = await loadEmoji();
  assert.ok(list.length > 1800);
  assert.ok(!list.some((e) => e.e === "🫡"), "Unicode 14 emoji nav");
  assert.deepEqual([...new Set(list.map((e) => e.g))].sort(), [0, 1, 3, 4, 5, 6, 7, 8, 9]);
  assert.ok(!list.some((e) => e.e === "🖕"));
});

test("īskods pirms kursora atver ieteikumus tikai pēc atstarpes vai rindas sākumā", () => {
  assert.deepEqual(shortcodeToken("sveiki :fi", 10), { query: "fi", start: 7, end: 10 });
  assert.deepEqual(shortcodeToken(":sirds", 6), { query: "sirds", start: 0, end: 6 });
  assert.equal(shortcodeToken("pulksten 12:30", 14), null);
  assert.equal(shortcodeToken("https://vaibo.lv", 8), null);
  assert.equal(shortcodeToken("tikai :f", 8), null);
});

test("meklē latviski un angliski, precīzs īskods ir pirmais", async () => {
  const list = await loadEmoji();
  assert.equal(searchEmoji(list, "sirds")[0]?.e, "❤️");
  assert.equal(searchEmoji(list, "uguns")[0]?.e, "🔥");
  assert.equal(searchEmoji(list, "fire")[0]?.e, "🔥");
  assert.equal(searchEmoji(list, ":+1:")[0]?.e, "👍");
  assert.ok(searchEmoji(list, "kaķ").some((e) => e.e === "🐱"));
  assert.deepEqual(searchEmoji(list, "   "), []);
  assert.deepEqual(searchEmoji(list, "zzzzqqq"), []);
});

test("pabeigti īskodi kļūst par emoji, laiks un nezināmi kodi paliek", async () => {
  const list = await loadEmoji();
  assert.equal(emojiForShortcode(list, "uguns"), "🔥");
  assert.equal(emojiForShortcode(list, "nav_tada"), null);
  assert.equal(replaceShortcodes(list, "labi :fire: un :sirds:"), "labi 🔥 un ❤️");
  assert.equal(replaceShortcodes(list, "sākums 12:100: un :nav_tada:"), "sākums 12:100: un :nav_tada:");
  assert.equal(replaceShortcodes(list, "<b>:fire:</b>"), "<b>🔥</b>");
});

test("insertAt ieliek kursora vietā un atgriež jauno kursoru", () => {
  assert.deepEqual(insertAt("ab", 1, 1, "🔥"), { text: "a🔥b", caret: 3 });
  assert.deepEqual(insertAt("x :fi y", 2, 5, "🔥"), { text: "x 🔥 y", caret: 4 });
});

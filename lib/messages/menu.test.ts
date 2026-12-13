import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_FORWARD, allowedTargets, copyText, forumLink, messageLink, toggleSelection, type ForwardTarget } from "./menu";

const target = (clubId: string, isPrivate: boolean): ForwardTarget => ({
  channelId: `ch-${clubId}`,
  channelName: "čats",
  clubId,
  clubName: clubId,
  clubSlug: clubId,
  color: "#000",
  isPrivate,
});

test("publiskas grupas ziņu var pārsūtīt uz jebkuru savu kanālu", () => {
  const targets = [target("a", false), target("b", true)];
  assert.equal(allowedTargets(targets, { clubId: "a", isPrivate: false }).length, 2);
});

test("privātas grupas ziņa paliek tajā pašā grupā", () => {
  const targets = [target("a", false), target("b", true), target("c", true)];
  assert.deepEqual(
    allowedTargets(targets, { clubId: "b", isPrivate: true }).map((t) => t.clubId),
    ["b"],
  );
});

test("saite uz ziņu un foruma atbildi", () => {
  assert.equal(messageLink("https://vaibo.lv", "vtdt-web", "m1"), "https://vaibo.lv/g/vtdt-web/cats?z=m1");
  assert.equal(forumLink("https://vaibo.lv", "vtdt-web", "p1"), "https://vaibo.lv/g/vtdt-web/forums/p1");
  assert.equal(forumLink("https://vaibo.lv", "vtdt-web", "p1", "c1"), "https://vaibo.lv/g/vtdt-web/forums/p1#atbilde-c1");
});

test("vairāku ziņu kopēšana dod vienu rindu katrai ziņai", () => {
  const text = copyText([
    { author: "anna", createdAt: "2026-12-13T08:05:00Z", text: "sveiki" },
    { author: "janis", createdAt: "2026-12-13T08:06:00Z", text: null },
  ]);
  const lines = text.split("\n");
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^anna \(.+10:05\): sveiki$/);
  assert.match(lines[1], /^janis \(.+\): \[bez teksta\]$/);
});

test("atzīmēšana ieslēdz, izslēdz un nepārsniedz limitu, sākotnējo sarakstu nemaina", () => {
  const start = ["a"];
  assert.deepEqual(toggleSelection(start, "b"), ["a", "b"]);
  assert.deepEqual(toggleSelection(start, "a"), []);
  assert.deepEqual(start, ["a"]);
  const full = Array.from({ length: MAX_FORWARD }, (_, i) => `m${i}`);
  assert.equal(toggleSelection(full, "x").length, MAX_FORWARD);
});

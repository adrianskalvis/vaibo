import { test } from "node:test";
import assert from "node:assert/strict";
import {
  clubOrder,
  move,
  newFolderId,
  normalize,
  step,
  takeOut,
  ungroup,
  updateFolder,
  type RailLayout,
} from "./layout";
import { parseLayout } from "./schema";

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const C = "00000000-0000-4000-8000-00000000000c";
const D = "00000000-0000-4000-8000-00000000000d";
const opts = { colorOf: () => "debess" as const, makeId: () => "f_test1" };
const flat = (ids: string[]): RailLayout => ({ v: 1, items: ids.map((id) => ({ t: "club", id })) });

test("normalize: jaunas grupas beigās, pamestās pazūd, mape ar vienu grupu izjūk", () => {
  const saved: RailLayout = {
    v: 1,
    items: [
      { t: "club", id: C },
      { t: "folder", id: "f_old1", name: "Skola", color: "zale", open: false, clubs: [A, D] },
    ],
  };
  const result = normalize(saved, [A, B, C]);
  assert.deepEqual(result.items, [
    { t: "club", id: C },
    { t: "club", id: A },
    { t: "club", id: B },
  ]);
});

test("normalize: bez saglabātā paliek datubāzes secība", () => {
  assert.deepEqual(clubOrder(normalize(null, [A, B, C])), [A, B, C]);
});

test("move: pārkārto pirms un pēc", () => {
  const layout = flat([A, B, C]);
  assert.deepEqual(clubOrder(move(layout, C, { type: "before", targetId: A }, opts)), [C, A, B]);
  assert.deepEqual(clubOrder(move(layout, A, { type: "after", targetId: C }, opts)), [B, C, A]);
  assert.deepEqual(clubOrder(layout), [A, B, C], "dotais izkārtojums nemainās");
});

test("move into: grupa uz grupas izveido atvērtu mapi mērķa krāsā", () => {
  const result = move(flat([A, B, C]), C, { type: "into", targetId: A }, opts);
  assert.deepEqual(result.items, [
    { t: "folder", id: "f_test1", name: "Jaunā mape", color: "debess", open: true, clubs: [A, C] },
    { t: "club", id: B },
  ]);
});

test("move into: grupa uz mapes pievienojas mapei", () => {
  const withFolder = move(flat([A, B, C]), B, { type: "into", targetId: A }, opts);
  const result = move(withFolder, C, { type: "into", targetId: "f_test1" }, opts);
  assert.equal(result.items.length, 1);
  assert.deepEqual(clubOrder(result), [A, B, C]);
});

test("move: izvelkot otro pēdējo grupu, mape izjūk", () => {
  const withFolder = move(flat([A, B, C]), B, { type: "into", targetId: A }, opts);
  const result = move(withFolder, B, { type: "after", targetId: C }, opts);
  assert.deepEqual(result.items, [
    { t: "club", id: A },
    { t: "club", id: C },
    { t: "club", id: B },
  ]);
});

test("move: mapi nevar ielikt mapē, tā nostājas blakus", () => {
  let layout = move(flat([A, B, C, D]), B, { type: "into", targetId: A }, { ...opts, makeId: () => "f_one1" });
  layout = move(layout, D, { type: "into", targetId: C }, { ...opts, makeId: () => "f_two2" });
  const result = move(layout, "f_two2", { type: "into", targetId: A }, opts);
  assert.deepEqual(result.items.map((i) => i.id), ["f_one1", "f_two2"]);
  const before = move(layout, "f_two2", { type: "before", targetId: B }, opts);
  assert.deepEqual(before.items.map((i) => i.id), ["f_two2", "f_one1"]);
});

test("move: grupa blakus grupai mapē nonāk tajā mapē", () => {
  const withFolder = move(flat([A, B, C]), B, { type: "into", targetId: A }, opts);
  const result = move(withFolder, C, { type: "before", targetId: B }, opts);
  assert.equal(result.items[0].t, "folder");
  assert.deepEqual(clubOrder(result), [A, C, B]);
});

test("step: augšējā līmenī maina vietām, malās neko nedara", () => {
  assert.deepEqual(clubOrder(step(flat([A, B, C]), B, -1)), [B, A, C]);
  assert.deepEqual(clubOrder(step(flat([A, B, C]), C, 1)), [A, B, C]);
});

test("step: no mapes malas grupa iziet ārā", () => {
  const withFolder = move(flat([A, B, C]), B, { type: "into", targetId: A }, opts);
  const out = step(withFolder, A, -1);
  assert.deepEqual(out.items.map((i) => i.id), [A, B, C], "mapē palika viena grupa, tāpēc mape izjuka");
  const inside = step(withFolder, A, 1);
  assert.deepEqual(clubOrder(inside), [B, A, C]);
  assert.equal(inside.items[0].t, "folder");
});

test("updateFolder, ungroup, takeOut", () => {
  const withFolder = move(flat([A, B, C]), B, { type: "into", targetId: A }, opts);
  const renamed = updateFolder(withFolder, "f_test1", { name: "  Skola  ", color: "kirsis", open: false });
  assert.deepEqual(renamed.items[0], { t: "folder", id: "f_test1", name: "Skola", color: "kirsis", open: false, clubs: [A, B] });
  const blank = updateFolder(withFolder, "f_test1", { name: "   " }).items[0];
  assert.equal(blank.t === "folder" ? blank.name : null, "Jaunā mape", "tukšs nosaukums paliek iepriekšējais");
  assert.deepEqual(clubOrder(ungroup(withFolder, "f_test1")), [A, B, C]);
  assert.equal(ungroup(withFolder, "f_test1").items.length, 3);
  assert.deepEqual(takeOut(withFolder, A).items, [{ t: "club", id: B }, { t: "club", id: A }, { t: "club", id: C }]);
});

test("parseLayout: pieņem derīgu, atsaka svešas atslēgas un sliktu krāsu", () => {
  const good = move(flat([A, B]), B, { type: "into", targetId: A }, opts);
  assert.deepEqual(parseLayout(good), good);
  assert.equal(parseLayout({ ...good, extra: 1 }), null);
  assert.equal(parseLayout({ v: 1, items: [{ t: "club", id: "nav-uuid" }] }), null);
  assert.equal(parseLayout({ v: 1, items: [{ ...good.items[0], color: "melns" }] }), null);
  assert.equal(parseLayout(null), null);
  assert.equal(parseLayout({ v: 1, items: [{ t: "club", id: A }, { t: "club", id: A }] }), null, "dublikāts");
  assert.equal(parseLayout({ v: 1, items: [{ t: "club", id: A.toUpperCase() }] }), null, "lielie burti");
  assert.equal(parseLayout({ v: 1, items: [{ ...good.items[0], name: "a\u202Eb" }] }), null, "bidi zīme");
});

test("newFolderId atbilst datubāzes formai", () => {
  assert.match(newFolderId(() => 0), /^f_[a-z0-9]{4,20}$/);
  assert.match(newFolderId(() => 0.999999), /^f_[a-z0-9]{4,20}$/);
});

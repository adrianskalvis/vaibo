import { test } from "node:test";
import assert from "node:assert/strict";
import { clearFilter, forumHref, hasFilter, parseForumFilter, withGroupToggled, withSort, withTagToggled } from "./forum-filter";

const BASE = "/g/vaibo/forums";

test("tukša adrese dod jaunākās bez filtra", () => {
  assert.deepEqual(parseForumFilter({}), { sort: "jaunakas", tags: [], groups: [] });
});

test("veca kārtošana aktivas kļūst par jaunākajām", () => {
  assert.equal(parseForumFilter({ sort: "aktivas" }).sort, "jaunakas");
});

test("vairākas birkas un grupas no atkārtotiem parametriem", () => {
  const f = parseForumFilter({ sort: "neatbildetas", birka: ["jautājums", "projekts"], grupa: ["game-jam-lv", "vtdt-web"] });
  assert.deepEqual(f, { sort: "neatbildetas", tags: ["jautājums", "projekts"], groups: ["game-jam-lv", "vtdt-web"] });
});

test("nezināmas birkas, dubulti un ļaunas grupas tiek izmestas", () => {
  const f = parseForumFilter({ birka: ["jautājums", "jautājums", "<script>"], grupa: ["A", "x", "ok-grupa", "../etc"] });
  assert.deepEqual(f.tags, ["jautājums"]);
  assert.deepEqual(f.groups, ["ok-grupa"]);
});

test("filtrā ne vairāk kā 5 grupas", () => {
  const f = parseForumFilter({ grupa: ["aa", "bb", "cc", "dd", "ee", "ff", "gg"] });
  assert.equal(f.groups.length, 5);
});

test("adrese bez noklusētās kārtošanas un ar kodētām birkām", () => {
  const f = parseForumFilter({ birka: "palīdzība", grupa: "game-jam-lv" });
  assert.equal(forumHref(BASE, f), `${BASE}?birka=pal%C4%ABdz%C4%ABba&grupa=game-jam-lv`);
  assert.equal(forumHref(BASE, clearFilter(f)), BASE);
  assert.equal(forumHref(BASE, withSort(clearFilter(f), "popularakas")), `${BASE}?sort=popularakas`);
});

test("birkas un grupas pārslēgšana nemaina sākotnējo filtru", () => {
  const f = parseForumFilter({ grupa: "game-jam-lv" });
  const added = withTagToggled(f, "projekts");
  const removed = withGroupToggled(f, "game-jam-lv");
  assert.deepEqual(f.tags, []);
  assert.deepEqual(added.tags, ["projekts"]);
  assert.deepEqual(removed.groups, []);
  assert.equal(hasFilter(f), true);
  assert.equal(hasFilter(removed), false);
});

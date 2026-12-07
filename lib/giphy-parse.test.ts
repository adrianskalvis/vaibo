// Vienību testi GIPHY atbildes pārbaudei. Palaišana: npm run test:unit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseGif, parseGifList } from "./giphy-parse";
import { gifBox, gifSrc, isGifId } from "./gif";

const raw = (over: Record<string, unknown> = {}) => ({
  id: "zOvBKUUEERdNm",
  title: "Programmer Coding GIF",
  rating: "g",
  images: { original: { width: "320", height: "180" } },
  ...over,
});

test("derīgs GIF: ID, nosaukums un izmēri no original", () => {
  assert.deepEqual(parseGif(raw()), { id: "zOvBKUUEERdNm", title: "Programmer Coding GIF", width: 320, height: 180, rating: "g" });
});

test("r un pg-13 GIF tiek izmesti, pg der", () => {
  assert.equal(parseGif(raw({ rating: "r" })), null);
  assert.equal(parseGif(raw({ rating: "pg-13" })), null);
  assert.equal(parseGif(raw({ rating: "pg" }))?.rating, "pg");
});

test("ID ar slīpsvītru, punktiem vai HTML neder", () => {
  for (const id of ["../etc", "a b c d e", "<script>", "abc", 42]) {
    assert.equal(parseGif(raw({ id })), null, String(id));
  }
});

test("nosaukums bez vadības simboliem un ne garāks par 140 zīmēm", () => {
  assert.equal(parseGif(raw({ title: "a‮b\u0000c" }))?.title, "abc");
  assert.equal(parseGif(raw({ title: "a\u200Bb\uFEFFc\u2028d\u061Ce" }))?.title, "abcde");
  assert.equal([...(parseGif(raw({ title: "ā".repeat(300) }))?.title ?? "")].length, 140);
});

test("saraksts izmet dublikātus un bojātus ierakstus", () => {
  const list = parseGifList({ data: [raw(), raw(), raw({ id: "bad id" }), raw({ id: "MwzSdFnlOvS1Ppge6M", images: {} })] });
  assert.deepEqual(list.map((g) => g.id), ["zOvBKUUEERdNm"]);
  assert.deepEqual(parseGifList(null), []);
});

test("adrese tikai uz media.giphy.com, ziņā ne augstāk par 200 px un ne platāk par 320 px", () => {
  assert.equal(gifSrc("zOvBKUUEERdNm", "message"), "https://media.giphy.com/media/zOvBKUUEERdNm/200.webp");
  assert.throws(() => gifSrc("../x", "thumb"));
  assert.ok(isGifId("zOvBKUUEERdNm"));
  assert.deepEqual(gifBox({ width: 320, height: 180 }), { width: 320, height: 180 });
  assert.deepEqual(gifBox({ width: 480, height: 480 }), { width: 200, height: 200 });
  assert.deepEqual(gifBox({ width: 1000, height: 100 }), { width: 320, height: 32 });
});

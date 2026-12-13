import { test } from "node:test";
import assert from "node:assert/strict";
import { highlightCode, unwrapInsideWords } from "./highlight";

test("highlightCode neiekrāso atslēgvārdus latviešu vārdu iekšpusē", () => {
  const html = highlightCode("mēģinājumi = 0\nminējums = int(x)\nfor i in range(3): pass", "python") ?? "";
  assert.ok(html.startsWith("mēģinājumi = "), html);
  assert.ok(html.includes("\nminējums = "), html);
  assert.match(html, /<span class="hljs-keyword">for<\/span> i <span class="hljs-keyword">in<\/span>/);
});

test("unwrapInsideWords noņem tikai spanus, kam blakus ir burts", () => {
  assert.equal(unwrapInsideWords('ģ<span class="hljs-keyword">in</span>ā'), "ginā".replace("g", "ģ"));
  assert.equal(unwrapInsideWords('<span class="hljs-keyword">in</span> x'), '<span class="hljs-keyword">in</span> x');
});

test("highlightCode ar valodu text atgriež null", () => {
  assert.equal(highlightCode("print(1)", "text"), null);
});

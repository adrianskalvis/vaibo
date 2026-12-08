// Vienību testi koda blokiem: ``` sadalīšana, ielīmēta koda atpazīšana un valodas minēšana. Palaišana: npm run test:unit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { detectLanguage, looksLikeCode, splitFences, wrapAsFence } from "./fence";

test("teksts bez ``` paliek viens teksta gabals", () => {
  assert.deepEqual(splitFences("sveiki\nkā iet?"), [{ type: "text", text: "sveiki\nkā iet?" }]);
  assert.deepEqual(splitFences(""), []);
});

test("viens bloks ar valodu starp diviem teksta gabaliem", () => {
  const body = "paskaties:\n```JS\nconst a = 1;\n  return a;\n```\nstrādā?";
  assert.deepEqual(splitFences(body), [
    { type: "text", text: "paskaties:" },
    { type: "code", lang: "js", code: "const a = 1;\n  return a;" },
    { type: "text", text: "strādā?" },
  ]);
});

test("divi bloki pēc kārtas, otrais bez valodas, \\r\\n tiek saprasts", () => {
  const body = "```python\nprint(1)\n```\r\nun\r\n```\nx\n```";
  assert.deepEqual(splitFences(body), [
    { type: "code", lang: "python", code: "print(1)" },
    { type: "text", text: "un" },
    { type: "code", lang: null, code: "x" },
  ]);
});

test("neaizvērts bloks paņem visu atlikušo tekstu kā kodu", () => {
  assert.deepEqual(splitFences("sākums\n```c++\nint x;\nint y;"), [
    { type: "text", text: "sākums" },
    { type: "code", lang: "c++", code: "int x;\nint y;" },
  ]);
});

test("nederīga valoda kļūst par null, teksts nepazūd", () => {
  assert.deepEqual(splitFences('```<script>alert(1)</script>\nx\n```'), [
    { type: "code", lang: null, code: "<script>alert(1)</script>\nx" },
  ]);
  assert.deepEqual(splitFences("```" + "a".repeat(21) + "\nx\n```")[0], {
    type: "code",
    lang: null,
    code: "a".repeat(21) + "\nx",
  });
  assert.equal((splitFences("```c#\nx\n```")[0] as { lang: string }).lang, "c#");
});

test("vienas rindas ```kods``` kļūst par bloku", () => {
  assert.deepEqual(splitFences("```print(1)```"), [{ type: "code", lang: null, code: "print(1)" }]);
});

test("ielīmēts kods tiek atpazīts", () => {
  assert.equal(looksLikeCode("const sum = (a, b) => a + b;\nconsole.log(sum(1, 2));"), true);
  assert.equal(looksLikeCode("def greet(name):\n    return f'Sveiki, {name}'"), true);
  assert.equal(looksLikeCode('<div class="card">\n  <p>Sveiki</p>\n</div>'), true);
  assert.equal(looksLikeCode("SELECT id, name\nFROM users\nWHERE xp > 100;"), true);
  assert.equal(looksLikeCode("for (int i = 0; i < 10; i++) {\n  printf(\"%d\", i);\n}"), true);
});

test("parasts teksts un saites netiek uzskatītas par kodu", () => {
  assert.equal(looksLikeCode("Sveiki, kā iet?\nRīt būšu skolā pēc otrās stundas."), false);
  assert.equal(looksLikeCode("Es importēju failu, bet nestrādā.\nKāds var palīdzēt?"), false);
  assert.equal(looksLikeCode("https://vaibo.lv/g/vtdt/kanals/123"), false);
  assert.equal(looksLikeCode("https://vaibo.lv/a\nhttps://github.com/vaibo/b"), false);
  assert.equal(looksLikeCode("const a = 1;"), false, "viena rinda nav bloks");
  assert.equal(looksLikeCode("```js\nconst a = 1;\nlet b = 2;\n```"), false, "jau ir bloks");
});

test("valodu min pēc tipiskām pazīmēm", () => {
  assert.equal(detectLanguage("def add(a, b):\n    return a + b"), "python");
  assert.equal(detectLanguage("const add = (a, b) => a + b;\nconsole.log(add(1, 2));"), "javascript");
  assert.equal(detectLanguage("interface User {\n  name: string;\n}\nconst u: User = { name: 'A' };"), "typescript");
  assert.equal(detectLanguage("<!doctype html>\n<html><body><p>Sveiki</p></body></html>"), "html");
  assert.equal(detectLanguage(".card {\n  color: var(--zale);\n  padding: 8px;\n}"), "css");
  assert.equal(detectLanguage("SELECT id FROM profiles WHERE xp > 10;"), "sql");
  assert.equal(detectLanguage('{\n  "name": "vaibo",\n  "xp": 10\n}'), "json");
  assert.equal(detectLanguage("#include <iostream>\nint main() { std::cout << 1; }"), "cpp");
  assert.equal(detectLanguage("#include <stdio.h>\nint main() { printf(\"1\"); }"), "c");
  assert.equal(detectLanguage("public class A {\n  public static void main(String[] args) {\n    System.out.println(1);\n  }\n}"), "java");
  assert.equal(detectLanguage("using System;\nConsole.WriteLine(\"1\");"), "csharp");
  assert.equal(detectLanguage("<?php\necho $name;"), "php");
  assert.equal(detectLanguage("npm install\ngit push origin main"), "bash");
  assert.equal(detectLanguage("Sveiki, kā iet?"), null);
});

test("wrapAsFence pievieno valodu un nogriež beigu atstarpes", () => {
  assert.equal(wrapAsFence("def f():\n    return 1\n\n"), "```python\ndef f():\n    return 1\n```");
  assert.equal(wrapAsFence("kaut kas\ncits"), "```\nkaut kas\ncits\n```");
  const wrapped = wrapAsFence("SELECT 1 AS x;");
  assert.deepEqual(splitFences(wrapped), [{ type: "code", lang: "sql", code: "SELECT 1 AS x;" }]);
});

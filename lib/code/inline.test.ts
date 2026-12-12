// Vienību testi noformējumam rindā un čata komandām. Palaišana: npm run test:unit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseInline } from "./inline";
import { isInsideOpenFence } from "./fence";
import { commandQuery, matchCommands, parseCommand } from "../chat/commands";

test("teksts bez noformējuma paliek viens gabals", () => {
  assert.deepEqual(parseInline("sveiki, kā iet?"), [{ type: "text", text: "sveiki, kā iet?" }]);
  assert.deepEqual(parseInline(""), []);
});

test("kods rindā, treknraksts un saite", () => {
  assert.deepEqual(parseInline("palaid `npm run dev` un **pārlādē** https://vaibo.lv/g."), [
    { type: "text", text: "palaid " },
    { type: "code", text: "npm run dev" },
    { type: "text", text: " un " },
    { type: "bold", children: [{ type: "text", text: "pārlādē" }] },
    { type: "text", text: " " },
    { type: "link", href: "https://vaibo.lv/g", text: "https://vaibo.lv/g" },
    { type: "text", text: "." },
  ]);
});

test("koda iekšienē nav ne treknraksta, ne saites", () => {
  assert.deepEqual(parseInline("`**a** https://x.lv`"), [{ type: "code", text: "**a** https://x.lv" }]);
});

test("saite treknrakstā", () => {
  assert.deepEqual(parseInline("**https://x.lv**"), [
    { type: "bold", children: [{ type: "link", href: "https://x.lv/", text: "https://x.lv" }] },
  ]);
});

test("pieminēšana, bet ne e-pasts", () => {
  assert.deepEqual(parseInline("@Anna_k paskaties, raksti uz a@b.lv"), [
    { type: "mention", username: "anna_k" },
    { type: "text", text: " paskaties, raksti uz a@b.lv" },
  ]);
  assert.deepEqual(parseInline("(@liga.)"), [
    { type: "text", text: "(" },
    { type: "mention", username: "liga" },
    { type: "text", text: ".)" },
  ]);
});

test("bīstamas adreses un HTML paliek teksts", () => {
  assert.deepEqual(parseInline("javascript:alert(1) <b>x</b>"), [{ type: "text", text: "javascript:alert(1) <b>x</b>" }]);
  const nodes = parseInline('https://x.lv/"onmouseover=1');
  assert.equal(nodes[0].type, "link");
  assert.equal(nodes[0].type === "link" && nodes[0].href, "https://x.lv/");
});

test("nepabeigts noformējums paliek kā rakstīts", () => {
  assert.deepEqual(parseInline("2 ** 3 un `x"), [{ type: "text", text: "2 ** 3 un `x" }]);
});

test("pieminēšana tieši aiz koda vai treknraksta", () => {
  assert.deepEqual(parseInline("`x`@anna **b**@liga"), [
    { type: "code", text: "x" },
    { type: "mention", username: "anna" },
    { type: "text", text: " " },
    { type: "bold", children: [{ type: "text", text: "b" }] },
    { type: "mention", username: "liga" },
  ]);
});

test("ſ un Kelvina zīme nav segvārda burti", () => {
  assert.deepEqual(parseInline("@ſasha"), [{ type: "text", text: "@ſasha" }]);
});

test("bidi zīme saitē paliek teksts, ne-ASCII resursdators rāda punycode", () => {
  const bidi = "https://x.lv/‮gnp.exe";
  assert.deepEqual(parseInline(bidi), [{ type: "text", text: bidi }]);
  const [node] = parseInline("http://аpple.com");
  assert.equal(node.type, "link");
  assert.equal(node.type === "link" && node.text, "http://xn--pple-43d.com/");
});

test("garš teksts ar neaizvērtu ** un daudz mezgliem parsējas ātri", () => {
  for (const unit of ["**a `x` ", "**a x @bb ", "**a https://x.lv "]) {
    const text = unit.repeat(Math.ceil(20000 / unit.length)).slice(0, 20000);
    const t0 = performance.now();
    parseInline(text);
    assert.ok(performance.now() - t0 < 300, `${unit.trim()}: ${Math.round(performance.now() - t0)} ms`);
  }
});

test("/ izvēlne: vaicājums un atlase", () => {
  assert.equal(commandQuery("/"), "");
  assert.equal(commandQuery("/He"), "he");
  assert.equal(commandQuery("/so jautājums"), null);
  assert.equal(commandQuery("teksts /help"), null);
  assert.deepEqual(matchCommands("pal").map((c) => c.id), ["help"]);
  assert.equal(matchCommands("").length, 7);
});

test("komandas atpazīšana pirms sūtīšanas", () => {
  assert.equal(parseCommand("/help")?.command.id, "help");
  assert.equal(parseCommand("/palīgs")?.command.id, "help");
  const so = parseCommand("/so kā lasīt CSV");
  assert.equal(so?.command.id, "so");
  assert.equal(so?.arg, "kā lasīt CSV");
  assert.equal(parseCommand("/so"), null);
  assert.equal(parseCommand("/nezinu"), null);
  assert.equal(parseCommand("/home/lietotajs ir mape"), null);
});

test("Enter neaizvērtā koda blokā ieliek rindu", () => {
  assert.equal(isInsideOpenFence("```\n", 4), true);
  assert.equal(isInsideOpenFence("```\n\n```", 4), true);
  assert.equal(isInsideOpenFence("```js\nx\n```\n", 13), false);
  assert.equal(isInsideOpenFence("```", 3), true);
  assert.equal(isInsideOpenFence("```js\nx\n```", 11), false);
  assert.equal(isInsideOpenFence("teksts", 6), false);
  assert.equal(isInsideOpenFence("```x```\n", 8), false);
});

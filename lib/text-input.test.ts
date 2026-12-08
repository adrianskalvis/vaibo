// Tie paši gadījumi kā supabase/test.sql 78 un 95: JS noteikumi sakrīt ar vaibo_text_ok un vaibo_https_url_ok.
import { test } from "node:test";
import assert from "node:assert/strict";
import { httpsUrlOk, safeText, textOk } from "./text-input";

test("textOk rejects long, blank, invisible and bidi text like vaibo_text_ok", () => {
  assert.equal(textOk("a".repeat(10_000), 3, 40), false);
  assert.equal(textOk("     ", 3, 40), false);
  assert.equal(textOk("\u200B\u200B\u200B\u200B", 3, 40), false);
  assert.equal(textOk("abc\u202Edef", 3, 40), false);
  assert.equal(textOk("\u3164\u3164\u3164", 3, 40), false);
  assert.equal(textOk("\u00A0\u2800\u00A0", 1, 40), false);
  assert.equal(textOk("divas\nrindas", 3, 40), false);
  assert.equal(textOk("zvans\u0007", 3, 40, true), false);
});

test("textOk accepts HTML as text, Latvian letters, ZWJ emoji and counts code points", () => {
  assert.equal(textOk("divas\nrindas", 3, 40, true), true);
  assert.equal(textOk("<script>alert(1)</script>", 3, 40), true);
  assert.equal(textOk("Ķēķis ar garumzīmēm", 3, 40), true);
  assert.equal(textOk("\u{1F468}\u200D\u{1F469}\u200D\u{1F467} ģimene", 3, 40), true);
  assert.equal(textOk("🔥".repeat(40), 3, 40), true);
  assert.equal(textOk("🔥".repeat(50), 3, 40), false);
});

test("httpsUrlOk accepts plain https and rejects other schemes, spaces, bidi and length", () => {
  assert.equal(httpsUrlOk("https://lh3.googleusercontent.com/a/x=s96-c", 500), true);
  assert.equal(httpsUrlOk("http://x.lv/a.png", 500), false);
  assert.equal(httpsUrlOk("javascript:alert(1)", 500), false);
  assert.equal(httpsUrlOk("https://x.lv/a b", 500), false);
  assert.equal(httpsUrlOk("https://x.lv/\u202Egnp.exe", 500), false);
  assert.equal(httpsUrlOk(`https://x.lv/${"a".repeat(488)}`, 500), false);
});

test("safeText gives a Latvian error for 2 emoji in a 3-char minimum and for U+202E", () => {
  const name = safeText({ min: 3, max: 40, minMessage: "Nosaukumam vajag vismaz 3 burtus." });
  assert.equal(name.safeParse("🔥🔥").error?.issues[0]?.message, "Nosaukumam vajag vismaz 3 burtus.");
  assert.match(name.safeParse("grupa\u202Etxt").error?.issues[0]?.message ?? "", /neredzamas/);
  assert.equal(name.safeParse("  Laba grupa  ").data, "Laba grupa");
});

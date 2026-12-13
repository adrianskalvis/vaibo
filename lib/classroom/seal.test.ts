// Vienību testi Google tokenu šifrēšanai (BACKLOG K, Nakts 3 cikls 3). Palaišana: npm run test:unit.
import { test } from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { isSealed, openToken, parseSealKey, sealToken } from "./seal";

const KEY = randomBytes(32);
const USER = "00000000-0000-0000-0000-0000000000a1";
const OTHER = "00000000-0000-0000-0000-0000000000b2";

test("sealToken and openToken return the original token", () => {
  const sealed = sealToken("ya29.a0AfH6SM-example", KEY, USER, "access");
  assert.equal(openToken(sealed, [KEY], USER, "access"), "ya29.a0AfH6SM-example");
});

test("sealed value has a version prefix and does not contain the token", () => {
  const sealed = sealToken("1//refresh-token-example", KEY, USER, "refresh");
  assert.match(sealed, /^v1:[A-Za-z0-9_-]+$/);
  assert.ok(!sealed.includes("refresh-token-example"));
});

test("two seals of the same token differ (random IV)", () => {
  assert.notEqual(sealToken("same", KEY, USER, "access"), sealToken("same", KEY, USER, "access"));
});

test("openToken returns null for another user's row (AAD binds the user)", () => {
  const sealed = sealToken("token", KEY, USER, "access");
  assert.equal(openToken(sealed, [KEY], OTHER, "access"), null);
});

test("openToken returns null with the wrong key", () => {
  const sealed = sealToken("token", KEY, USER, "access");
  assert.equal(openToken(sealed, [randomBytes(32)], USER, "access"), null);
});

test("openToken returns null for a changed byte", () => {
  const sealed = sealToken("token", KEY, USER, "access");
  const body = Buffer.from(sealed.slice(3), "base64url");
  body[body.length - 1] ^= 1;
  assert.equal(openToken(`v1:${body.toString("base64url")}`, [KEY], USER, "access"), null);
});

test("openToken returns null for plain text, empty and short values", () => {
  assert.equal(openToken("ya29.plain-text-token", [KEY], USER, "access"), null);
  assert.equal(openToken("", [KEY], USER, "access"), null);
  assert.equal(openToken("v1:AAAA", [KEY], USER, "access"), null);
});

test("parseSealKey accepts 32 bytes in base64 and rejects other lengths", () => {
  assert.equal(parseSealKey(KEY.toString("base64"))?.length, 32);
  assert.equal(parseSealKey(randomBytes(16).toString("base64")), null);
  assert.equal(parseSealKey(""), null);
  assert.equal(parseSealKey("not base64 at all!"), null);
});

test("openToken returns null when access and refresh values are swapped", () => {
  const sealed = sealToken("token", KEY, USER, "refresh");
  assert.equal(openToken(sealed, [KEY], USER, "access"), null);
});

test("openToken opens a value sealed with the old key after rotation", () => {
  const oldKey = randomBytes(32);
  const sealed = sealToken("token", oldKey, USER, "access");
  assert.equal(openToken(sealed, [KEY, oldKey], USER, "access"), "token");
});

test("isSealed tells sealed values from v22 plain text", () => {
  assert.equal(isSealed(sealToken("token", KEY, USER, "access")), true);
  assert.equal(isSealed("ya29.plain"), false);
});

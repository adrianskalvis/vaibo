import { test } from "node:test";
import assert from "node:assert/strict";
import { SIGNED_TTL_S, isStale, signedUrlExpiry } from "./signed-url";

function jwt(payload: object): string {
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${part({ alg: "HS256", typ: "JWT" })}.${part(payload)}.paraksts`;
}

const BASE = "https://x.supabase.co/storage/v1/object/sign/attachments/a/b/c.png";

test("saite ir derīga 15 minūtes", () => {
  assert.equal(SIGNED_TTL_S, 15 * 60);
});

test("signedUrlExpiry nolasa exp no token parametra milisekundēs", () => {
  assert.equal(signedUrlExpiry(`${BASE}?token=${jwt({ exp: 1_800_000_000 })}`), 1_800_000_000_000);
});

test("signedUrlExpiry dod null bojātai vai svešai saitei", () => {
  assert.equal(signedUrlExpiry(`${BASE}?token=nav-jwt`), null);
  assert.equal(signedUrlExpiry(`${BASE}?token=${jwt({ sub: "x" })}`), null);
  assert.equal(signedUrlExpiry(BASE), null);
  assert.equal(signedUrlExpiry("nav saite"), null);
});

test("isStale: saite noveco minūti pirms beigām", () => {
  const url = `${BASE}?token=${jwt({ exp: 1000 })}`;
  assert.equal(isStale(url, 900_000), false);
  assert.equal(isStale(url, 940_001), true);
  assert.equal(isStale(url, 1_000_000), true);
});

test("isStale: saite bez nolasāma derīguma tiek uzskatīta par novecojušu", () => {
  assert.equal(isStale(`${BASE}?token=bojats`, 0), true);
  assert.equal(isStale(null, 0), true);
});

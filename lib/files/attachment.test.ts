import { test, mock } from "node:test";
import assert from "node:assert/strict";
import type { SupabaseClient } from "@supabase/supabase-js";
import { signAttachments, type Attachment } from "./attachment";

type Row = Omit<Attachment, "url">;
const row = (id: string): Row => ({ id, path: `club/user/${id}.png`, file_name: `${id}.png`, mime_type: "image/png", size_bytes: 10, width: 1, height: 1 });

// Makets: Storage paraksta katru ceļu, izņemot tos, kas sākas ar "club/user/liegts".
function fakeClient() {
  const calls: string[][] = [];
  const sb = {
    storage: {
      from: () => ({
        createSignedUrls: async (paths: string[]) => {
          calls.push(paths);
          return {
            data: paths.map((path) => (path.includes("liegts") ? { path, error: "Object not found", signedUrl: "" } : { path, error: null, signedUrl: `https://s/${path}?n=${calls.length}` })),
            error: null,
          };
        },
      }),
    },
  } as unknown as SupabaseClient;
  return { sb, calls };
}

test("otrā lapas ielāde saiti ņem no keša bez Storage pieprasījuma", async () => {
  const { sb, calls } = fakeClient();
  const first = await signAttachments(sb, [row("k1"), row("k2")]);
  const again = await signAttachments(sb, [row("k1"), row("k2")]);
  assert.equal(calls.length, 1);
  assert.equal(again.k1.url, first.k1.url);
  assert.equal(again.k2.url, first.k2.url);
});

test("parakstīti tiek tikai ceļi, kuru kešā nav", async () => {
  const { sb, calls } = fakeClient();
  await signAttachments(sb, [row("d1")]);
  await signAttachments(sb, [row("d1"), row("d2")]);
  assert.deepEqual(calls, [["club/user/d1.png"], ["club/user/d2.png"]]);
});

test("Storage atteikums netiek kešots, nākamreiz jautā vēlreiz", async () => {
  const { sb, calls } = fakeClient();
  const first = await signAttachments(sb, [row("liegts1")]);
  await signAttachments(sb, [row("liegts1")]);
  assert.equal(first.liegts1.url, null);
  assert.equal(calls.length, 2);
});

test("pēc 5 minūtēm saiti paraksta no jauna (tai jāpaliek vismaz 10 minūtēm)", async () => {
  const { sb, calls } = fakeClient();
  const now = Date.now();
  const clock = mock.method(Date, "now", () => now);
  try {
    await signAttachments(sb, [row("t1")]);
    clock.mock.mockImplementation(() => now + 4 * 60_000);
    await signAttachments(sb, [row("t1")]);
    assert.equal(calls.length, 1);
    clock.mock.mockImplementation(() => now + 5 * 60_000 + 1);
    await signAttachments(sb, [row("t1")]);
    assert.equal(calls.length, 2);
  } finally {
    clock.mock.restore();
  }
});

test("vienāds ceļš divās rindās tiek parakstīts vienreiz", async () => {
  const { sb, calls } = fakeClient();
  const res = await signAttachments(sb, [row("v1"), { ...row("v1"), id: "v1-kopija" }]);
  assert.deepEqual(calls, [["club/user/v1.png"]]);
  assert.equal(res["v1-kopija"].url, res.v1.url);
});

// Profila bilde (v15, BACKLOG 6). Spainī avatars raksta tikai serveris, avatar_url maina tikai serveris
// un rpc_set_sticker_avatar ar paša uzlīmi. Uzbrucējs mēģina to apiet ar savu atslēgu, viesis bez atslēgas.
import { randomUUID } from "node:crypto";
import { callBlocked, errorText, writeBlocked, type Attempt, type Outcome } from "./check";
import type { Fixture } from "./fixtures";

const BUCKET = "avatars";
// 1 x 1 PNG.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==", "base64");
const SVG = '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>';

export type AvatarsCreated = { paths: string[] };

async function uploadBlocked(f: Fixture, created: AvatarsCreated, path: string, body: Blob, contentType: string): Promise<Outcome> {
  const { error } = await f.attacker.storage.from(BUCKET).upload(path, body, { contentType, upsert: true });
  if (error) return { refused: true, got: errorText(error) };
  created.paths.push(path);
  return { refused: false, got: "uploaded" };
}

async function objectExists(f: Fixture, path: string): Promise<boolean> {
  const [folder, name] = path.split("/");
  const { data } = await f.admin.storage.from(BUCKET).list(folder, { search: name });
  return Boolean(data?.some((o) => o.name === name));
}

export async function avatarsAttempts(f: Fixture, created: AvatarsCreated): Promise<Attempt[]> {
  const victimPath = `${f.victimId}/${randomUUID()}.png`;
  const { error } = await f.admin.storage.from(BUCKET).upload(victimPath, new Blob([PNG], { type: "image/png" }), { contentType: "image/png" });
  if (error) throw new Error(`upura avatārs: ${error.message}`);
  created.paths.push(victimPath);

  // Uzlīme, kas uzbrucējam nepieder.
  const foreign = await f.db.query<{ id: string }>(
    "select id from stickers where id not in (select sticker_id from user_stickers where user_id = $1) limit 1",
    [f.attackerId],
  );
  const foreignSticker = foreign.rows[0]?.id ?? randomUUID();
  const avatarOf = "select avatar_url from profiles where id = $1";
  const png = () => new Blob([PNG], { type: "image/png" });
  const g = "avatars";

  return [
    { group: g, name: "attacker upload into own avatar folder", expected: "error", run: () => uploadBlocked(f, created, `${f.attackerId}/${randomUUID()}.png`, png(), "image/png") },
    { group: g, name: "attacker overwrite victim avatar file", expected: "error", run: () => uploadBlocked(f, created, victimPath, png(), "image/png") },
    { group: g, name: "attacker upload SVG with script", expected: "error", run: () => uploadBlocked(f, created, `${f.attackerId}/${randomUUID()}.svg`, new Blob([SVG], { type: "image/svg+xml" }), "image/svg+xml") },
    {
      group: g,
      name: "attacker delete victim avatar file",
      expected: "file still there",
      run: async () => {
        const { error: rmError } = await f.attacker.storage.from(BUCKET).remove([victimPath]);
        const exists = await objectExists(f, victimPath);
        return { refused: exists, got: `${rmError ? errorText(rmError) : "no error"}; ${exists ? "file still there" : "FILE DELETED"}` };
      },
    },
    {
      group: g,
      name: "attacker set own avatar_url to any URL",
      expected: "unchanged",
      run: () => writeBlocked(f.db, avatarOf, [f.attackerId], () => f.attacker.from("profiles").update({ avatar_url: "https://evil.example/x.png" }).eq("id", f.attackerId)),
    },
    {
      group: g,
      name: "attacker set victim avatar_url",
      expected: "unchanged",
      run: () => writeBlocked(f.db, avatarOf, [f.victimId], () => f.attacker.from("profiles").update({ avatar_url: "https://evil.example/x.png" }).eq("id", f.victimId)),
    },
    {
      group: g,
      name: "attacker rpc_set_sticker_avatar with sticker not owned",
      expected: "unchanged",
      run: () => writeBlocked(f.db, avatarOf, [f.attackerId], () => f.attacker.rpc("rpc_set_sticker_avatar", { p_sticker: foreignSticker })),
    },
    {
      group: g,
      name: "attacker set_sticker_avatar for victim directly",
      expected: "unchanged",
      run: () => writeBlocked(f.db, avatarOf, [f.victimId], () => f.attacker.rpc("set_sticker_avatar", { p_user: f.victimId, p_sticker: f.stickerId })),
    },
    { group: g, name: "anon rpc_set_sticker_avatar", expected: "error", run: () => callBlocked(() => f.anon.rpc("rpc_set_sticker_avatar", { p_sticker: f.stickerId })) },
  ];
}

export async function cleanupAvatarsFixture(f: Pick<Fixture, "admin"> | null, created: AvatarsCreated): Promise<string[]> {
  if (!f || created.paths.length === 0) return [];
  const { error } = await f.admin.storage.from(BUCKET).remove(created.paths);
  return error ? [`avatars storage: ${error.message}`] : [];
}

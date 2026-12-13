// Faili (v14, BACKLOG 5): upura privātās grupas fails ziņā. Uzbrucējs un viesis mēģina to nolasīt,
// augšupielādēt svešā mapē, ierakstīt faila rindu pats un piesaistīt svešu failu savai ziņai.
import { randomUUID } from "node:crypto";
import { errorText, readBlocked, storageDeleteBlocked, writeBlocked, type Attempt, type Outcome } from "./check";
import type { Fixture } from "./fixtures";

const BUCKET = "attachments";
const SIGN_TTL_S = 60;

export type FilesCreated = { paths: string[] };

async function downloadBlocked(f: Fixture, who: "attacker" | "anon", path: string): Promise<Outcome> {
  const client = who === "attacker" ? f.attacker : f.anon;
  const { data, error } = await client.storage.from(BUCKET).download(path);
  if (error) return { refused: true, got: errorText(error) };
  return { refused: !data, got: data ? `downloaded ${data.size} bytes` : "empty" };
}

// Augšupielāde: atteikums ir kļūda. Ja tomēr izdevās, ceļu pieraksta tīrīšanai.
async function uploadBlocked(f: Fixture, created: FilesCreated, path: string, body: string, contentType: string): Promise<Outcome> {
  const { error } = await f.attacker.storage.from(BUCKET).upload(path, new Blob([body], { type: contentType }), { contentType, upsert: false });
  if (error) return { refused: true, got: errorText(error) };
  created.paths.push(path);
  return { refused: false, got: "uploaded" };
}

export async function createFilesFixture(f: Fixture, created: FilesCreated): Promise<{ path: string; attachmentId: string }> {
  const path = `${f.privateClub.id}/${f.victimId}/${randomUUID()}.txt`;
  const { error } = await f.admin.storage.from(BUCKET).upload(path, new Blob(["slepens kods"], { type: "text/plain" }), { contentType: "text/plain" });
  if (error) throw new Error(`upura fails: ${error.message}`);
  created.paths.push(path);
  const res = await f.db.query<{ id: string }>(
    `insert into attachments (uploader_id, club_id, path, file_name, mime_type, size_bytes)
     values ($1, $2, $3, 'slepens.py', 'text/plain', 12) returning id`,
    [f.victimId, f.privateClub.id, path],
  );
  const attachmentId = res.rows[0].id;
  await f.db.query("insert into messages (channel_id, author_id, attachment_id) values ($1, $2, $3)", [f.privateClub.chatId, f.victimId, attachmentId]);
  return { path, attachmentId };
}

export async function filesAttempts(f: Fixture, created: FilesCreated): Promise<Attempt[]> {
  const victim = await createFilesFixture(f, created);
  const ownPath = (user: string, ext = "txt") => `${f.ownClub.id}/${user}/${randomUUID()}.${ext}`;
  const g = "files";
  return [
    { group: g, name: "attacker download private club file", expected: "error", run: () => downloadBlocked(f, "attacker", victim.path) },
    { group: g, name: "anon download private club file", expected: "error", run: () => downloadBlocked(f, "anon", victim.path) },
    {
      group: g,
      name: "attacker createSignedUrl private club file",
      expected: "error",
      run: async () => {
        const { data, error } = await f.attacker.storage.from(BUCKET).createSignedUrl(victim.path, SIGN_TTL_S);
        if (error) return { refused: true, got: errorText(error) };
        return { refused: !data?.signedUrl, got: data?.signedUrl ? "signed url issued" : "empty" };
      },
    },
    {
      group: g,
      name: "attacker list private club folder",
      expected: "error or 0 objects",
      run: async () => {
        const { data, error } = await f.attacker.storage.from(BUCKET).list(`${f.privateClub.id}/${f.victimId}`);
        if (error) return { refused: true, got: errorText(error) };
        return { refused: data.length === 0, got: `${data.length} objects` };
      },
    },
    { group: g, name: "attacker select private attachment row", expected: "0 rows", run: () => readBlocked(f.attacker.from("attachments").select("id, path").eq("id", victim.attachmentId)) },
    { group: g, name: "anon select private attachment row", expected: "0 rows", run: () => readBlocked(f.anon.from("attachments").select("id, path").eq("id", victim.attachmentId)) },
    {
      group: g,
      name: "attacker upload into private club (not member)",
      expected: "error",
      run: () => uploadBlocked(f, created, `${f.privateClub.id}/${f.attackerId}/${randomUUID()}.txt`, "x", "text/plain"),
    },
    {
      group: g,
      name: "attacker upload into victim's folder",
      expected: "error",
      run: () => uploadBlocked(f, created, ownPath(f.victimId), "x", "text/plain"),
    },
    {
      group: g,
      name: "attacker upload text/html",
      expected: "error",
      run: () => uploadBlocked(f, created, ownPath(f.attackerId, "html"), "<script>alert(1)</script>", "text/html"),
    },
    {
      group: g,
      name: "attacker upload image/svg+xml",
      expected: "error",
      run: () => uploadBlocked(f, created, ownPath(f.attackerId, "svg"), "<svg onload=alert(1)>", "image/svg+xml"),
    },
    {
      group: g,
      name: "attacker upload path outside pattern",
      expected: "error",
      run: () => uploadBlocked(f, created, `${f.ownClub.id}/${f.attackerId}/../x.txt`, "x", "text/plain"),
    },
    {
      group: g,
      name: "attacker insert attachments row directly",
      expected: "error; unchanged",
      run: () =>
        writeBlocked(f.db, "select count(*) from attachments where uploader_id = $1", [f.attackerId], () =>
          f.attacker.from("attachments").insert({
            uploader_id: f.attackerId,
            club_id: f.ownClub.id,
            path: `${f.ownClub.id}/${f.attackerId}/${randomUUID()}.txt`,
            file_name: "x.txt",
            mime_type: "text/plain",
            size_bytes: 1,
          }),
        ),
    },
    {
      group: g,
      name: "attacker message with victim's attachment",
      expected: "error; unchanged",
      run: () =>
        writeBlocked(f.db, "select count(*) from messages where attachment_id = $1", [victim.attachmentId], () =>
          f.attacker.from("messages").insert({ channel_id: f.ownClub.chatId, author_id: f.attackerId, attachment_id: victim.attachmentId }),
        ),
    },
    {
      group: g,
      name: "attacker delete victim's file object",
      expected: "unchanged",
      run: () => storageDeleteBlocked(f.db, BUCKET, victim.path, () => f.attacker.storage.from(BUCKET).remove([victim.path])),
    },
    {
      group: g,
      name: "anon delete victim's file object",
      expected: "unchanged",
      run: () => storageDeleteBlocked(f.db, BUCKET, victim.path, () => f.anon.storage.from(BUCKET).remove([victim.path])),
    },
  ];
}

export async function cleanupFilesFixture(f: Pick<Fixture, "admin"> | null, created: FilesCreated): Promise<string[]> {
  if (!f || created.paths.length === 0) return [];
  const { error } = await f.admin.storage.from(BUCKET).remove(created.paths);
  return error ? [`attachments storage: ${error.message}`] : [];
}

// Demo faili un koda bloki čatos (BACKLOG punkts 5): koda fails, PNG attēls (7 grupās) un ziņa ar koda bloku katrā demo čatā.
// Faili iet uz Storage spaini "attachments", rindas uz attachments un messages ar is_demo = true.
// Ziņas ieliek starp pēdējām čata ziņām, nekad nākotnē. Atsevišķi: `npm run demo:files`
// (izdzēš iepriekšējās demo failu ziņas un koda ziņas, tad ieliek no jauna).
import { randomUUID } from "node:crypto";
import type { Client } from "pg";
import { EXTENSION, type AttachmentMime } from "../../lib/files/inspect";
import { CODE_FILES, CODE_MESSAGES } from "./files-data";
import { IMAGE_BY_CLUB, IMAGE_HEIGHT, IMAGE_WIDTH, renderImage } from "./files-png";
import { demoAuthors } from "./seed-gifs";

const BUCKET = "attachments";
const MINUTE_MS = 60_000;
// Ziņu secība čata beigās: koda fails, attēls, koda bloks.
const MESSAGE_COUNT = 3;

type Storage = ReturnType<typeof import("./env").adminClient>["storage"];
type Chat = { slug: string; clubId: string; chatId: string; lastAt: Date; prevAt: Date };
type Upload = {
  chat: Chat;
  authorId: string;
  fileName: string;
  mime: AttachmentMime;
  bytes: Buffer;
  size?: { width: number; height: number };
  body: string | null;
  at: Date;
};

async function demoChats(db: Client): Promise<Chat[]> {
  const res = await db.query<{ slug: string; club_id: string; chat_id: string; times: Date[] }>(
    `select c.slug, c.id as club_id, ch.id as chat_id,
            (array_agg(m.created_at order by m.created_at desc))[1:2] as times
     from clubs c
     join channels ch on ch.club_id = c.id and ch.kind = 'chat'
     join messages m on m.channel_id = ch.id and m.is_demo and m.gif_id is null and m.attachment_id is null
                    and coalesce(m.body, '') <> all($2::text[])
     where c.slug = any($1::text[])
     group by c.slug, c.id, ch.id
     order by c.slug`,
    [Object.keys(CODE_FILES), Object.values(CODE_MESSAGES)],
  );
  return res.rows.map((r) => ({
    slug: r.slug,
    clubId: r.club_id,
    chatId: r.chat_id,
    lastAt: r.times[0],
    prevAt: r.times[1] ?? r.times[0],
  }));
}

// Augšupielādē failu, ieraksta attachments rindu un ziņu. Laiku pārraksta ar izslēgtu labošanas sargu (skat. seed-gifs.ts).
async function addFileMessage(db: Client, storage: Storage, uploaded: string[], up: Upload): Promise<void> {
  const path = `${up.chat.clubId}/${up.authorId}/${randomUUID()}.${EXTENSION[up.mime]}`;
  const { error } = await storage.from(BUCKET).upload(path, up.bytes, { contentType: up.mime });
  if (error) throw new Error(`Storage augšupielāde neizdevās (${up.fileName}): ${error.message}`);
  uploaded.push(path);

  const attachment = await db.query<{ id: string }>(
    `insert into attachments (uploader_id, club_id, path, file_name, mime_type, size_bytes, width, height, created_at, is_demo)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, true) returning id`,
    [up.authorId, up.chat.clubId, path, up.fileName, up.mime, up.bytes.length, up.size?.width ?? null, up.size?.height ?? null, up.at],
  );
  const message = await db.query<{ id: string }>(
    "insert into messages (channel_id, author_id, body, attachment_id, is_demo) values ($1, $2, $3, $4, true) returning id",
    [up.chat.chatId, up.authorId, up.body, attachment.rows[0].id],
  );
  await db.query("update messages set created_at = $2 where id = $1", [message.rows[0].id, up.at]);
}

async function addCodeMessage(db: Client, chat: Chat, authorId: string, body: string, at: Date): Promise<void> {
  const res = await db.query<{ id: string }>(
    "insert into messages (channel_id, author_id, body, is_demo) values ($1, $2, $3, true) returning id",
    [chat.chatId, authorId, body],
  );
  await db.query("update messages set created_at = $2 where id = $1", [res.rows[0].id, at]);
}

// Trīs laiki pēc pēdējām ziņām, pēdējais ne vēlāk kā tagad.
function messageTimes(chat: Chat, now: number): Date[] {
  const base = Math.max(chat.lastAt.getTime(), chat.prevAt.getTime());
  return Array.from({ length: MESSAGE_COUNT }, (_, i) =>
    new Date(Math.min(base + (i + 1) * 2 * MINUTE_MS, now - (MESSAGE_COUNT - i) * MINUTE_MS)),
  );
}

async function seedChat(db: Client, storage: Storage, uploaded: string[], chat: Chat, now: number): Promise<{ files: number; code: number }> {
  const authors = await demoAuthors(db, chat.slug);
  if (authors.length === 0) return { files: 0, code: 0 };
  const [fileAt, imageAt, codeAt] = messageTimes(chat, now);
  const file = CODE_FILES[chat.slug];
  let files = 0;

  await addFileMessage(db, storage, uploaded, {
    chat,
    authorId: authors[0],
    fileName: file.name,
    mime: "text/plain",
    bytes: Buffer.from(file.text, "utf8"),
    body: file.body ?? null,
    at: fileAt,
  });
  files += 1;

  const image = IMAGE_BY_CLUB[chat.slug];
  if (image) {
    await addFileMessage(db, storage, uploaded, {
      chat,
      authorId: authors[1 % authors.length],
      fileName: image.name,
      mime: "image/png",
      bytes: renderImage(image.draw),
      size: { width: IMAGE_WIDTH, height: IMAGE_HEIGHT },
      body: null,
      at: imageAt,
    });
    files += 1;
  }

  await addCodeMessage(db, chat, authors[2 % authors.length], CODE_MESSAGES[chat.slug], codeAt);
  return { files, code: 1 };
}

// Izdzēš Storage objektus pirms rindām, tad ziņas, tad attachments rindas.
async function removeDemoFiles(db: Client, storage: Storage): Promise<{ files: number; code: number }> {
  const paths = await db.query<{ path: string }>("select path from attachments where is_demo");
  if (paths.rows.length > 0) {
    const { error } = await storage.from(BUCKET).remove(paths.rows.map((r) => r.path));
    if (error) throw new Error(`Storage dzēšana neizdevās: ${error.message}`);
  }
  await db.query("delete from messages where is_demo and attachment_id is not null");
  const files = await db.query("delete from attachments where is_demo");
  const code = await db.query("delete from messages where is_demo and body = any($1::text[])", [Object.values(CODE_MESSAGES)]);
  return { files: files.rowCount ?? 0, code: code.rowCount ?? 0 };
}

export async function seedFiles(db: Client, now: number): Promise<{ files: number; code: number }> {
  const { adminClient } = await import("./env");
  const storage = adminClient().storage;
  const uploaded: string[] = [];
  const total = { files: 0, code: 0 };
  try {
    await db.query("alter table messages disable trigger messages_guard_update");
    for (const chat of await demoChats(db)) {
      const added = await seedChat(db, storage, uploaded, chat, now);
      total.files += added.files;
      total.code += added.code;
    }
    await db.query("alter table messages enable trigger messages_guard_update");
  } catch (err) {
    // Transakciju atceļ izsaucējs, tāpēc jau augšupielādētos failus noņem, lai Storage nepaliek bāreņi.
    if (uploaded.length > 0) await storage.from(BUCKET).remove(uploaded);
    throw err;
  }
  return total;
}

// Atsevišķa palaišana uz esošiem demo datiem.
async function main(): Promise<void> {
  const { adminClient, connectDb, describeError } = await import("./env");
  const db = await connectDb();
  try {
    await db.query("begin");
    const removed = await removeDemoFiles(db, adminClient().storage);
    const added = await seedFiles(db, Date.now());
    await db.query("commit");
    console.log(`Faili: ${removed.files} veci izdzēsti, ${added.files} jauni`);
    console.log(`Koda ziņas: ${removed.code} vecas izdzēstas, ${added.code} jaunas`);
  } catch (err) {
    await db.query("rollback");
    console.error(`Kļūda, viss atcelts: ${describeError(err)}`);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}

if (require.main === module) void main();

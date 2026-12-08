// Demo GIF ziņas čatos (BACKLOG punkts 4): 2 GIF katrā demo čatā, īsti GIF no GIPHY ar rating=pg.
// GIF ieraksta giphy_gifs (pārbaudīto GIF tabula) un ziņu ar is_demo = true starp pēdējām čata ziņām,
// lai tie redzami, atverot čatu. Vajag GIPHY_API_KEY. Bez tās solis tiek izlaists.
// Atsevišķi: `npm run demo:gifs` (izdzēš iepriekšējās demo GIF ziņas un ieliek no jauna).
import type { Client } from "pg";
import { parseGifList, type VettedGif } from "../../lib/giphy-parse";

// Meklējamie vārdi katrai grupai: GIPHY saprot angliski.
const CLUB_TERMS: Readonly<Record<string, readonly [string, string]>> = {
  vaibo: ["hello wave", "pizza party"],
  "vtdt-web": ["it works", "web developer"],
  "python-pirmie-soli": ["python code", "mind blown"],
  "game-jam-lv": ["game over", "level up"],
  "dp2-1-kurss": ["homework", "studying"],
  "discord-botu-darbnica": ["robot dance", "beep boop"],
  "linux-homelab": ["this is fine", "server room"],
  "hakatona-komanda-bitkrasa": ["teamwork", "no sleep"],
  "robotikas-pulcins": ["robot", "high five"],
};

const SEARCH_LIMIT = 10;
const MINUTE_MS = 60_000;
const MIN_GIFS = 15;

type Chat = { slug: string; chatId: string; lastAt: Date; prevAt: Date };

async function giphySearch(apiKey: string, query: string): Promise<VettedGif[]> {
  const url = new URL("https://api.giphy.com/v1/gifs/search");
  url.search = new URLSearchParams({ q: query, limit: String(SEARCH_LIMIT), rating: "pg", lang: "en", api_key: apiKey }).toString();
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  // Atslēga ir URL, tāpēc kļūdā tikai vaicājums un statuss.
  if (!res.ok) throw new Error(`GIPHY "${query}" HTTP ${res.status}`);
  return parseGifList(await res.json());
}

async function demoChats(db: Client): Promise<Chat[]> {
  const res = await db.query<{ slug: string; chat_id: string; times: Date[] }>(
    `select c.slug, ch.id as chat_id,
            (array_agg(m.created_at order by m.created_at desc))[1:2] as times
     from clubs c
     join channels ch on ch.club_id = c.id and ch.kind = 'chat'
     join messages m on m.channel_id = ch.id and m.is_demo and m.gif_id is null
     where c.slug = any($1::text[])
     group by c.slug, ch.id
     order by c.slug`,
    [Object.keys(CLUB_TERMS)],
  );
  return res.rows.map((r) => ({ slug: r.slug, chatId: r.chat_id, lastAt: r.times[0], prevAt: r.times[1] ?? r.times[0] }));
}

export async function demoAuthors(db: Client, slug: string): Promise<string[]> {
  const res = await db.query<{ id: string }>(
    `select p.id from club_members cm join clubs c on c.id = cm.club_id join profiles p on p.id = cm.user_id
     where c.slug = $1 and p.is_demo order by p.username`,
    [slug],
  );
  return res.rows.map((r) => r.id);
}

// Ievieto GIF ziņu ar norādīto laiku. check_message_insert liek now(), tāpēc laiku pārraksta
// ar izslēgtu labošanas sargu, tāpat kā seed-content.ts. Tā pati transakcija.
async function insertGifMessage(db: Client, chatId: string, authorId: string, gif: VettedGif, at: Date): Promise<void> {
  await db.query(
    "insert into giphy_gifs (id, title, width, height, rating) values ($1, $2, $3, $4, $5) on conflict (id) do nothing",
    [gif.id, gif.title, gif.width, gif.height, gif.rating],
  );
  const res = await db.query<{ id: string }>(
    "insert into messages (channel_id, author_id, gif_id, is_demo) values ($1, $2, $3, true) returning id",
    [chatId, authorId, gif.id],
  );
  await db.query("update messages set created_at = $2 where id = $1", [res.rows[0].id, at]);
}

export async function seedGifs(db: Client, apiKey: string | undefined, now: number): Promise<number> {
  if (!apiKey) {
    console.log("GIF: GIPHY_API_KEY nav, demo GIF izlaisti");
    return 0;
  }
  const used = new Set<string>();
  let count = 0;
  await db.query("alter table messages disable trigger messages_guard_update");
  for (const chat of await demoChats(db)) {
    const authors = await demoAuthors(db, chat.slug);
    if (authors.length === 0) continue;
    const terms = CLUB_TERMS[chat.slug];
    // Pirmais GIF starp pēdējām divām ziņām, otrais pēc pēdējās. Nekad ne nākotnē.
    const times = [
      new Date(Math.min(now, chat.prevAt.getTime() + MINUTE_MS)),
      new Date(Math.min(now - MINUTE_MS, chat.lastAt.getTime() + 3 * MINUTE_MS)),
    ];
    for (const [i, term] of terms.entries()) {
      const gif = (await giphySearch(apiKey, term)).find((g) => !used.has(g.id));
      if (!gif) continue;
      used.add(gif.id);
      await insertGifMessage(db, chat.chatId, authors[(count * 7 + i) % authors.length], gif, times[i]);
      count += 1;
    }
  }
  await db.query("alter table messages enable trigger messages_guard_update");
  if (count < MIN_GIFS) console.log(`GIF: tikai ${count} no ${MIN_GIFS}, GIPHY atrada mazāk`);
  return count;
}

// Atsevišķa palaišana uz esošiem demo datiem.
async function main(): Promise<void> {
  const { connectDb, describeError, envValue } = await import("./env");
  const db = await connectDb();
  try {
    await db.query("begin");
    const removed = await db.query("delete from messages where is_demo and gif_id is not null");
    const added = await seedGifs(db, envValue("GIPHY_API_KEY"), Date.now());
    await db.query("commit");
    console.log(`GIF ziņas: ${removed.rowCount ?? 0} vecas izdzēstas, ${added} jaunas`);
  } catch (err) {
    await db.query("rollback");
    console.error(`Kļūda, viss atcelts: ${describeError(err)}`);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}

if (require.main === module) void main();

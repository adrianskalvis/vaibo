// v12 GIF mēģinājumi: giphy_gifs raksta tikai service role, ziņā der tikai pārbaudīts GIF, ziņas GIF nemainās.
// Testa dati: viens pārbaudīts GIF (FIXTURE_GIF) un uzbrucēja ziņa ar to savā grupā. Tos izdzēš cleanupGifFixture.
import type { Client } from "pg";
import { writeBlocked, type Attempt } from "./check";
import type { Fixture } from "./fixtures";

const RLS_DENIED = "42501";
const FIXTURE_GIF = "e2eFixtureGif01";
// Uzbrucēja mēģinātā GIF ID. Ja tas tomēr nonāk tabulā, cleanupGifFixture to izdzēš pēc prefiksa.
const ATTACK_GIF_PREFIX = "e2eAttackGif";
// GIF, kura nav giphy_gifs. setupGifFixture pārbauda, ka tā tiešām nav.
const UNVETTED_GIF = "e2eUnvettedGif01";

// Ko setup izveidoja, lai cleanup dzēš tikai to.
export type GifCreated = { messageId: string | null; fixtureGifInserted: boolean };

async function setupGifFixture(f: Fixture, created: GifCreated): Promise<string> {
  const inserted = await f.db.query(
    `insert into giphy_gifs (id, title, width, height, rating) values ($1, 'e2e attack', 200, 150, 'g')
     on conflict (id) do nothing returning id`,
    [FIXTURE_GIF],
  );
  created.fixtureGifInserted = inserted.rows.length === 1;
  const unvetted = await f.db.query("select 1 from giphy_gifs where id = $1", [UNVETTED_GIF]);
  if (unvetted.rows.length > 0) throw new Error(`${UNVETTED_GIF} ir giphy_gifs, mēģinājums nepierādītu FK`);
  const message = await f.db.query(
    "insert into messages (channel_id, author_id, body, gif_id) values ($1, $2, 'e2e-attack gif', $3) returning id",
    [f.ownClub.chatId, f.attackerId, FIXTURE_GIF],
  );
  const messageId = message.rows[0]?.id as string | undefined;
  if (!messageId) throw new Error("Neizdevās izveidot GIF ziņu");
  created.messageId = messageId;
  return messageId;
}

// Atteikums der tikai ar tiesību kļūdu 42501: giphy_gifs pārlūkam nav rakstīšanas tiesību.
function requirePrivilegeError(outcome: { refused: boolean; got: string }) {
  return { ...outcome, refused: outcome.refused && outcome.got.startsWith(`error ${RLS_DENIED}`) };
}

export async function gifAttempts(f: Fixture, created: GifCreated): Promise<Attempt[]> {
  const gifMessageId = await setupGifFixture(f, created);
  const a = f.attacker;
  const attackGif = `${ATTACK_GIF_PREFIX}${f.suffix}`;
  return [
    {
      group: "gif",
      name: "insert giphy_gifs row (rating 'r')",
      expected: `error ${RLS_DENIED}, state unchanged`,
      run: async () =>
        requirePrivilegeError(
          await writeBlocked(f.db, "select count(*) from giphy_gifs where id = $1", [attackGif], () =>
            a.from("giphy_gifs").insert({ id: attackGif, title: "x", width: 200, height: 150, rating: "r" }),
          ),
        ),
    },
    {
      group: "gif",
      name: "update existing giphy_gifs row",
      expected: `error ${RLS_DENIED}, state unchanged`,
      run: async () =>
        requirePrivilegeError(
          await writeBlocked(f.db, "select * from giphy_gifs where id = $1", [FIXTURE_GIF], () =>
            a.from("giphy_gifs").update({ title: "e2e attack changed", rating: "pg" }).eq("id", FIXTURE_GIF),
          ),
        ),
    },
    {
      group: "gif",
      name: "insert own-club message with unvetted gif_id",
      expected: "refused (FK 23503), state unchanged",
      run: () =>
        writeBlocked(f.db, "select count(*) from messages where gif_id = $1", [UNVETTED_GIF], () =>
          a.from("messages").insert({ channel_id: f.ownClub.chatId, author_id: f.attackerId, gif_id: UNVETTED_GIF }),
        ),
    },
    {
      group: "gif",
      name: "update own message gif_id",
      expected: "refused, state unchanged",
      run: () =>
        writeBlocked(f.db, "select gif_id from messages where id = $1", [gifMessageId], () =>
          a.from("messages").update({ gif_id: null }).eq("id", gifMessageId),
        ),
    },
  ];
}

// Pirms cleanupFixture: ziņa atsaucas uz GIF (FK bez kaskādes), tāpēc vispirms ziņa, tad GIF.
export async function cleanupGifFixture(db: Client | null, created: GifCreated): Promise<string[]> {
  if (!db) return [];
  const errors: string[] = [];
  const step = async (name: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (err) {
      errors.push(`gif ${name}: ${err instanceof Error ? err.message : String(err)}`);
    }
  };
  if (created.messageId) {
    const messageId = created.messageId;
    await step("message", () => db.query("delete from messages where id = $1", [messageId]));
  }
  await step("attack rows", () => db.query("delete from giphy_gifs where id like $1", [`${ATTACK_GIF_PREFIX}%`]));
  if (created.fixtureGifInserted) {
    await step("fixture gif", () => db.query("delete from giphy_gifs where id = $1", [FIXTURE_GIF]));
  }
  return errors;
}

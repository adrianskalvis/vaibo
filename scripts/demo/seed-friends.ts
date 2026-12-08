// Demo draugi (BACKLOG 9): demo lietotāji pēc segvārda secības ir aplī, katrs draugs ar 2 nākamajiem un 2 iepriekšējiem
// (4 apstiprināti draugi katram), plus 2 gaidoši pieprasījumi. Caur friend_request un friend_respond, kā lietotnē.
// Atkārtota palaišana vispirms izdzēš demo lietotāju savstarpējās draudzības. demo:reset tās izdzēš līdzi profiliem (cascade).
// Atsevišķi: `npm run demo:friends`.
import type { Client } from "pg";

const RING_OFFSETS = [1, 2] as const;
const PENDING_OFFSET = 5;
const PENDING_COUNT = 2;

export type FriendCounts = { accepted: number; pending: number };

export async function seedFriends(db: Client): Promise<FriendCounts> {
  const res = await db.query<{ id: string }>("select id from profiles where is_demo order by username");
  const ids = res.rows.map((r) => r.id);
  if (ids.length <= PENDING_OFFSET) return { accepted: 0, pending: 0 };

  await db.query(
    `delete from friendships f using profiles a, profiles b
      where a.id = f.requester_id and b.id = f.addressee_id and a.is_demo and b.is_demo`,
  );
  const at = (i: number) => ids[i % ids.length];
  for (const [i, me] of ids.entries()) {
    for (const offset of RING_OFFSETS) {
      await db.query("select friend_request($1, $2)", [me, at(i + offset)]);
      await db.query("select friend_respond($1, $2, true)", [at(i + offset), me]);
    }
  }
  for (let i = 0; i < PENDING_COUNT; i += 1) {
    await db.query("select friend_request($1, $2)", [at(i), at(i + PENDING_OFFSET)]);
  }

  const counts = await db.query<{ accepted: number; pending: number }>(
    `select count(*) filter (where f.status = 'accepted')::int as accepted, count(*) filter (where f.status = 'pending')::int as pending
       from friendships f join profiles a on a.id = f.requester_id join profiles b on b.id = f.addressee_id
      where a.is_demo and b.is_demo`,
  );
  return counts.rows[0];
}

async function main(): Promise<void> {
  const { connectDb, describeError } = await import("./env");
  const db = await connectDb();
  try {
    await db.query("begin");
    const counts = await seedFriends(db);
    await db.query("commit");
    console.log(`Demo draudzības: ${counts.accepted} apstiprinātas, ${counts.pending} gaida`);
  } catch (err) {
    await db.query("rollback");
    console.error(`Kļūda: ${describeError(err)}`);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}

if (require.main === module) void main();

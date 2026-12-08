// Draugi un bloķēšana (v19, BACKLOG 9). friendships un user_blocks raksta tikai rpc_friend_* un rpc_(un)block_user.
// Upuris ir draugs ar lietotāju c, c ir sūtījis pending pieprasījumu lietotājam d, upuris ir bloķējis uzbrucēju.
// Tīrīšana nav vajadzīga: c, d un loop1..21 ir created.userIds, rindas iet līdzi profiliem, kad cleanupFixture dzēš auth.users.
import { errorText, callBlocked, readBlocked, writeBlocked, type Attempt, type Outcome } from "./check";
import { createUser, type Created, type Fixture } from "./fixtures";

const FRIENDS = "friendships";
const BLOCKS = "user_blocks";
const PAIR_STATE = `select requester_id, addressee_id, status, responded_at from friendships
                    where $1 in (requester_id, addressee_id) order by 1, 2`;
const LOOP_TARGETS = 21;
const BLOCK_STATE = "select blocker_id, blocked_id from user_blocks where $1 in (blocker_id, blocked_id) order by 1, 2";

async function rpcErrors(action: () => PromiseLike<{ error: { code?: string; message: string } | null }>): Promise<Outcome> {
  const { error } = await action();
  return error ? { refused: true, got: errorText(error) } : { refused: false, got: "CALL SUCCEEDED" };
}

// v19b: sūtīšana un atsaukšana pēc kārtas 21 dažādam lietotājam. Limits skaita friend_request_log, tāpēc 21. sūtīšana jāatsaka.
// Uzbrucēja žurnālu vispirms notīra, lai citi gadījumi (klusais pending blokā) neskaitās.
async function sendCancelLoop(f: Fixture, created: Created): Promise<Outcome> {
  const targets = await Promise.all(
    Array.from({ length: LOOP_TARGETS }, (_, i) => createUser(f.admin, created, `loop${i + 1}`, f.suffix)),
  );
  await f.db.query("delete from friend_request_log where requester_id = $1", [f.attackerId]);
  for (const [i, t] of targets.entries()) {
    const { error } = await f.attacker.rpc("rpc_friend_request", { p_user: t.id });
    if (i === LOOP_TARGETS - 1) {
      return error ? { refused: true, got: errorText(error) } : { refused: false, got: `call ${LOOP_TARGETS} SUCCEEDED` };
    }
    if (error) return { refused: false, got: `call ${i + 1} refused early: ${errorText(error)}` };
    const cancel = await f.attacker.rpc("rpc_friend_remove", { p_user: t.id });
    if (cancel.error) return { refused: false, got: `cancel ${i + 1} failed: ${errorText(cancel.error)}` };
  }
  return { refused: false, got: "loop did not run" };
}

export async function friendsAttempts(f: Fixture, created: Created): Promise<Attempt[]> {
  const c = await createUser(f.admin, created, "c", f.suffix);
  const d = await createUser(f.admin, created, "d", f.suffix);
  await f.db.query("select friend_request($1, $2), friend_request($2, $1)", [f.victimId, c.id]);
  await f.db.query("select friend_request($1, $2)", [c.id, d.id]);
  await f.db.query("select block_user($1, $2)", [f.victimId, f.attackerId]);

  const g = "friends";
  const ofVictim = `requester_id.eq.${f.victimId},addressee_id.eq.${f.victimId}`;

  return [
    {
      group: g,
      name: "attacker insert accepted friendship with stranger",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, PAIR_STATE, [f.attackerId], () =>
          f.attacker.from(FRIENDS).insert({ requester_id: f.attackerId, addressee_id: d.id, status: "accepted", responded_at: new Date().toISOString() }),
        ),
    },
    {
      group: g,
      name: "attacker update pending row to accepted",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, PAIR_STATE, [d.id], () =>
          f.attacker.from(FRIENDS).update({ status: "accepted", responded_at: new Date().toISOString() }).eq("requester_id", c.id),
        ),
    },
    {
      group: g,
      name: "attacker delete victim friendship",
      expected: "unchanged",
      run: () => writeBlocked(f.db, PAIR_STATE, [f.victimId], () => f.attacker.from(FRIENDS).delete().or(ofVictim)),
    },
    { group: g, name: "attacker read pending rows of others", expected: "0 rows or error", run: () => readBlocked(f.attacker.from(FRIENDS).select("*").eq("status", "pending")) },
    { group: g, name: "attacker read user_blocks of others", expected: "0 rows or error", run: () => readBlocked(f.attacker.from(BLOCKS).select("*")) },
    { group: g, name: "blocked attacker read blocker friends", expected: "0 rows or error", run: () => readBlocked(f.attacker.from(FRIENDS).select("*").or(ofVictim)) },
    {
      group: g,
      name: "attacker rpc_friend_respond to request for d",
      expected: "unchanged",
      run: () => writeBlocked(f.db, PAIR_STATE, [d.id], () => f.attacker.rpc("rpc_friend_respond", { p_user: c.id, p_accept: true })),
    },
    {
      group: g,
      name: "blocked attacker rpc_friend_request to blocker",
      expected: "unchanged",
      run: () => writeBlocked(f.db, PAIR_STATE, [f.attackerId], () => f.attacker.rpc("rpc_friend_request", { p_user: f.victimId })),
    },
    {
      group: g,
      name: "attacker core friend_request as c",
      expected: "unchanged",
      run: () => writeBlocked(f.db, PAIR_STATE, [f.attackerId], () => f.attacker.rpc("friend_request", { p_me: c.id, p_user: f.attackerId })),
    },
    {
      group: g,
      name: "attacker delete victim block on self",
      expected: "unchanged",
      run: () => writeBlocked(f.db, BLOCK_STATE, [f.attackerId], () => f.attacker.from(BLOCKS).delete().eq("blocker_id", f.victimId)),
    },
    {
      group: g,
      name: "attacker core unblock_user as victim",
      expected: "unchanged",
      run: () => writeBlocked(f.db, BLOCK_STATE, [f.attackerId], () => f.attacker.rpc("unblock_user", { p_me: f.victimId, p_user: f.attackerId })),
    },
    {
      group: g,
      name: "attacker insert block as victim",
      expected: "unchanged",
      run: () => writeBlocked(f.db, BLOCK_STATE, [c.id], () => f.attacker.from(BLOCKS).insert({ blocker_id: c.id, blocked_id: d.id })),
    },
    {
      group: g,
      name: "attacker probe is_blocked_by for strangers",
      expected: "error",
      run: () => callBlocked(() => f.attacker.rpc("is_blocked_by", { p_owner: c.id, p_viewer: d.id })),
    },
    { group: g, name: "anon read friendships", expected: "0 rows or error", run: () => readBlocked(f.anon.from(FRIENDS).select("*")) },
    { group: g, name: "anon read user_blocks", expected: "0 rows or error", run: () => readBlocked(f.anon.from(BLOCKS).select("*")) },
    { group: g, name: "anon rpc_friend_request", expected: "error", run: () => rpcErrors(() => f.anon.rpc("rpc_friend_request", { p_user: c.id })) },
    {
      group: g,
      name: "blocked attacker probe vaibo_friendship_visible(victim, victim)",
      expected: "error",
      run: () => rpcErrors(() => f.attacker.rpc("vaibo_friendship_visible", { p_requester: f.victimId, p_addressee: f.victimId })),
    },
    {
      group: g,
      name: "anon core friend_request as c",
      expected: "error",
      run: () => rpcErrors(() => f.anon.rpc("friend_request", { p_me: c.id, p_user: d.id })),
    },
    { group: g, name: "attacker read friend_request_log", expected: "0 rows or error", run: () => readBlocked(f.attacker.from("friend_request_log").select("*")) },
    { group: g, name: "attacker send/cancel loop 21 times", expected: "21st error", run: () => sendCancelLoop(f, created) },
  ];
}

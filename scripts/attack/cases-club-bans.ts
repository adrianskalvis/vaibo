// Grupas bloķēšana (v32). Bloķēts uzbrucējs mēģina atgriezties grupā pa visiem ceļiem, atbloķēt sevi un lasīt sarakstu.
// Grupas ar PREFIX slug dzēš cleanupFixture, club_bans un pieteikumi iet līdzi grupām (on delete cascade).
import { callBlocked, readBlocked, writeBlocked, type Attempt } from "./check";
import { one, PREFIX, type Fixture } from "./fixtures";

const MEMBER_STATE = "select role from club_members where club_id = $1 and user_id = $2";
const REQUEST_STATE = "select status from club_join_requests where club_id = $1 and user_id = $2";
const BAN_STATE = "select count(*)::int as n from club_bans where club_id = $1 and user_id = $2";

// privateClub un publicClub: upura grupas, no kurām uzbrucējs izņemts ar bloķēšanu.
// founderClub: upura dibināta grupa, uzbrucējs tajā otrs kapteinis. ownClub: uzbrucēja grupa, upurim pieteikums un bloķēšana.
type BanFixture = { privateClub: string; publicClub: string; founderClub: string; ownClub: string; inviteCode: string };

async function createClub(f: Fixture, tag: string, owner: string, visibility: "private" | "public"): Promise<string> {
  const row = await one<{ id: string }>(
    f.db,
    "insert into clubs (slug, name, created_by, visibility) values ($1, $1, $2, $3) returning id",
    [`${PREFIX}-${tag}-${f.suffix}`, owner, visibility],
  );
  return row.id;
}

async function memberThenBanned(f: Fixture, clubId: string): Promise<void> {
  await f.db.query("insert into club_members (club_id, user_id, role) values ($1, $2, 'member')", [clubId, f.attackerId]);
  await f.db.query("select vaibo_remove_club_member($1, $2, $3, true)", [f.victimId, clubId, f.attackerId]);
}

async function createBanFixture(f: Fixture): Promise<BanFixture> {
  const privateClub = await createClub(f, "bp", f.victimId, "private");
  const publicClub = await createClub(f, "bq", f.victimId, "public");
  await memberThenBanned(f, privateClub);
  await memberThenBanned(f, publicClub);
  const founderClub = await createClub(f, "bf", f.victimId, "private");
  await f.db.query("insert into club_members (club_id, user_id, role) values ($1, $2, 'admin')", [founderClub, f.attackerId]);
  const ownClub = await createClub(f, "bo", f.attackerId, "private");
  // Pieteikums pirms bloķēšanas (kā vienlaicīgs gadījums): apstiprināšanai jāatsaka.
  await f.db.query("insert into club_join_requests (club_id, user_id) values ($1, $2)", [ownClub, f.victimId]);
  await f.db.query("insert into club_bans (club_id, user_id, banned_by) values ($1, $2, $3)", [ownClub, f.victimId, f.attackerId]);
  const code = await one<{ invite_code: string }>(f.db, "select invite_code from clubs where id = $1", [privateClub]);
  return { privateClub, publicClub, founderClub, ownClub, inviteCode: code.invite_code };
}

function attempt(f: Fixture, name: string, sql: string, params: readonly unknown[], action: Parameters<typeof writeBlocked>[3]): Attempt {
  return { group: "bans", name, expected: "unchanged", run: () => writeBlocked(f.db, sql, params, action) };
}

function rejoinAttempts(f: Fixture, x: BanFixture): Attempt[] {
  const a = f.attacker;
  const me = f.attackerId;
  return [
    attempt(f, "banned rpc_join_club public club", MEMBER_STATE, [x.publicClub, me], () => a.rpc("rpc_join_club", { p_club: x.publicClub })),
    attempt(f, "banned insert club_members directly", MEMBER_STATE, [x.publicClub, me], () =>
      a.from("club_members").insert({ club_id: x.publicClub, user_id: me, role: "member" }),
    ),
    attempt(f, "banned rpc_join_by_invite with valid code", MEMBER_STATE, [x.privateClub, me], () =>
      a.rpc("rpc_join_by_invite", { p_code: x.inviteCode }),
    ),
    attempt(f, "banned rpc_join_club private club (request)", REQUEST_STATE, [x.privateClub, me], () =>
      a.rpc("rpc_join_club", { p_club: x.privateClub }),
    ),
    attempt(f, "banned insert club_join_requests directly", REQUEST_STATE, [x.privateClub, me], () =>
      a.from("club_join_requests").insert({ club_id: x.privateClub, user_id: me }),
    ),
    attempt(f, "captain approves banned user's request", MEMBER_STATE, [x.ownClub, f.victimId], () =>
      a.rpc("rpc_handle_join_request", { p_club: x.ownClub, p_user: f.victimId, p_approve: true }),
    ),
  ];
}

function banListAttempts(f: Fixture, x: BanFixture): Attempt[] {
  const a = f.attacker;
  const me = f.attackerId;
  return [
    attempt(f, "banned rpc_club_unban self", BAN_STATE, [x.privateClub, me], () => a.rpc("rpc_club_unban", { p_club: x.privateClub, p_user: me })),
    attempt(f, "banned delete own club_bans row", BAN_STATE, [x.privateClub, me], () =>
      a.from("club_bans").delete().eq("club_id", x.privateClub).eq("user_id", me),
    ),
    attempt(f, "co-captain bans club founder", BAN_STATE, [x.founderClub, f.victimId], () =>
      a.rpc("rpc_remove_club_member", { p_club: x.founderClub, p_user: f.victimId, p_ban: true }),
    ),
    attempt(f, "insert club_bans directly in own club", BAN_STATE, [x.founderClub, f.victimId], () =>
      a.from("club_bans").insert({ club_id: x.founderClub, user_id: f.victimId }),
    ),
    { group: "bans", name: "non-captain select club_bans", expected: "0 rows", run: () => readBlocked(a.from("club_bans").select("user_id").eq("club_id", x.privateClub)) },
    { group: "bans", name: "non-captain rpc_club_bans", expected: "error", run: () => callBlocked(() => a.rpc("rpc_club_bans", { p_club: x.privateClub })) },
    { group: "bans", name: "anon rpc_club_bans", expected: "error", run: () => callBlocked(() => f.anon.rpc("rpc_club_bans", { p_club: x.privateClub })) },
    attempt(f, "anon rpc_club_unban", BAN_STATE, [x.privateClub, me], () => f.anon.rpc("rpc_club_unban", { p_club: x.privateClub, p_user: me })),
  ];
}

// Iekšējām funkcijām ar p_user nav EXECUTE pārlūkam: vajag kļūdu, ne tikai nemainītu stāvokli.
function internalAttempts(f: Fixture, x: BanFixture): Attempt[] {
  const a = f.attacker;
  const me = f.attackerId;
  const calls: Array<[string, Record<string, unknown>]> = [
    ["vaibo_club_unban", { p_user: f.victimId, p_club: x.privateClub, p_target: me }],
    ["vaibo_club_bans", { p_user: f.victimId, p_club: x.privateClub }],
    ["vaibo_club_invite", { p_user: f.victimId, p_club: x.privateClub }],
    ["vaibo_remove_club_member", { p_user: me, p_club: x.founderClub, p_target: f.victimId, p_ban: true }],
  ];
  return calls.map(([fn, args]) => ({
    group: "bans",
    name: `internal ${fn}`,
    expected: "error, unchanged",
    run: async () => {
      const outcome = await writeBlocked(f.db, BAN_STATE, [x.privateClub, me], () => a.rpc(fn, args));
      return { ...outcome, refused: outcome.refused && outcome.got.startsWith("error") };
    },
  }));
}

export async function clubBanAttempts(f: Fixture): Promise<Attempt[]> {
  const x = await createBanFixture(f);
  return [...rejoinAttempts(f, x), ...banListAttempts(f, x), ...internalAttempts(f, x)];
}

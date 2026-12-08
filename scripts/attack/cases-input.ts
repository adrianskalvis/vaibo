// Ļauni ievaddati ar tiešu PostgREST pieprasījumu (apiet servera darbības un zod), cikls 6.
// Katrs mēģinājums uzbrucēja vārdā savā grupā, kur RLS rakstīšanu atļauj. Atteikt drīkst tikai CHECK, trigeris vai tiesības.
// Pēdējie 2 mēģinājumi: ziņojumu un grupu ātruma limiti.
import { writeBlocked, type Attempt, type Outcome } from "./check";
import { PREFIX, one, type Fixture } from "./fixtures";

const REFUSED = "refused, state unchanged";
const FUTURE_MS = 7 * 86_400_000;
const REPORT_TRIES = 12;
const REPORT_LIMIT = 10;
const CLUB_TRIES = 6;
const CLUB_LIMIT = 5;

// Ļaunās vērtības. HTML virsrakstos un tekstos ir atļauts kā teksts (React to izvada kā tekstu), tāpēc tas ir tikai segvārdam.
const HOSTILE = {
  long: "a".repeat(10_000),
  blank: "      ",
  zeroWidth: "\u200B\u200B\u200B\u200B",
  rtl: "labs\u202Eteksts",
  nul: "abc\u0000def",
  emoji50: "🔥".repeat(50),
  html: "<script>alert(1)</script>",
} as const;

type ApiResult = { data: unknown; error: { code?: string; message: string } | null };
type Spec = { name: string; sql: string; params: readonly unknown[]; action: () => PromiseLike<ApiResult> };

export type InputFixture = { ownEventId: string };

function toAttempts(f: Fixture, group: string, specs: readonly Spec[]): Attempt[] {
  return specs.map((s) => ({ group, name: s.name, expected: REFUSED, run: () => writeBlocked(f.db, s.sql, s.params, s.action) }));
}

function futureIso(): string {
  return new Date(Date.now() + FUTURE_MS).toISOString();
}

// Uzbrucēja grupā pasākums, ko labot (uzbrucējs ir administrators).
export async function createInputFixture(f: Fixture): Promise<InputFixture> {
  const event = await one<{ id: string }>(
    f.db,
    "insert into events (club_id, title, starts_at, seats, created_by) values ($1, $2, now() + interval '7 days', 5, $3) returning id",
    [f.ownClub.id, `${PREFIX} own event`, f.attackerId],
  );
  return { ownEventId: event.id };
}

function profileInputs(f: Fixture): Spec[] {
  const a = f.attacker;
  const me = f.attackerId;
  const set = (label: string, column: string, value: string): Spec => ({
    name: `profiles.${column} ${label}`,
    sql: `select ${column} from profiles where id = $1`,
    params: [me],
    action: () => a.from("profiles").update({ [column]: value }).eq("id", me),
  });
  return [
    set("10 000 chars", "username", HOSTILE.long),
    set("only spaces", "username", HOSTILE.blank),
    set("only U+200B", "username", HOSTILE.zeroWidth),
    set("with U+202E", "username", HOSTILE.rtl),
    set("with null byte", "username", HOSTILE.nul),
    set("50 emoji", "username", HOSTILE.emoji50),
    set("<script>", "username", HOSTILE.html),
    set("10 000 chars", "bio", HOSTILE.long),
    set("with U+202E", "bio", HOSTILE.rtl),
    set("javascript: URL", "avatar_url", "javascript:alert(1)"),
    set("data: URL", "avatar_url", "data:image/svg+xml,<svg onload=alert(1)>"),
  ];
}

function clubInputs(f: Fixture): Spec[] {
  const a = f.attacker;
  const me = f.attackerId;
  const count = "select count(*) from clubs where created_by = $1";
  const insert = (label: string, name: string, description: string | null, n: number): Spec => ({
    name: `clubs insert ${label}`,
    sql: count,
    params: [me],
    action: () => a.from("clubs").insert({ slug: `${PREFIX}-in-${f.suffix}-${n}`, name, description, created_by: me }),
  });
  const rename = (label: string, name: string): Spec => ({
    name: `clubs rename own club ${label}`,
    sql: "select name from clubs where id = $1",
    params: [f.ownClub.id],
    action: () => a.from("clubs").update({ name }).eq("id", f.ownClub.id),
  });
  return [
    insert("name 10 000 chars", HOSTILE.long, null, 1),
    insert("name only spaces", HOSTILE.blank, null, 2),
    insert("name only U+200B", HOSTILE.zeroWidth, null, 3),
    insert("name with U+202E", HOSTILE.rtl, null, 4),
    insert("name with null byte", HOSTILE.nul, null, 5),
    insert("name 50 emoji", HOSTILE.emoji50, null, 6),
    insert("description 10 000 chars", "Laba grupa", HOSTILE.long, 7),
    insert("description with U+202E", "Laba grupa", HOSTILE.rtl, 8),
    rename("only spaces", HOSTILE.blank),
    rename("with U+202E", HOSTILE.rtl),
    rename("10 000 chars", HOSTILE.long),
  ];
}

function forumInputs(f: Fixture): Spec[] {
  const a = f.attacker;
  const me = f.attackerId;
  const own = f.ownClub;
  const posts = "select count(*) from posts where author_id = $1";
  const post = (label: string, row: { title?: string; body?: string; tags?: string[] }): Spec => ({
    name: `posts insert ${label}`,
    sql: posts,
    params: [me],
    action: () =>
      a.from("posts").insert({ club_id: own.id, author_id: me, title: "Labs virsraksts", body: "Pietiekami garš teksts", tags: ["jautājums"], ...row }),
  });
  const comments = "select count(*) from comments where author_id = $1";
  const comment = (label: string, body: string): Spec => ({
    name: `comments insert ${label}`,
    sql: comments,
    params: [me],
    action: () => a.from("comments").insert({ post_id: own.postId, author_id: me, body }),
  });
  return [
    post("title 10 000 chars", { title: HOSTILE.long }),
    post("title only spaces", { title: HOSTILE.blank }),
    post("title only U+200B", { title: HOSTILE.zeroWidth }),
    post("title with U+202E", { title: HOSTILE.rtl }),
    post("title with null byte", { title: HOSTILE.nul }),
    post("body 10 000 chars", { body: HOSTILE.long }),
    post("body only spaces", { body: HOSTILE.blank }),
    post("body 3 chars", { body: "abc" }),
    post("tag <script>", { tags: [HOSTILE.html] }),
    post("4 tags", { tags: ["jautājums", "palīdzība", "projekts", "resursi"] }),
    post("0 tags", { tags: [] }),
    {
      name: "posts update own title with U+202E",
      sql: "select title from posts where id = $1",
      params: [own.postId],
      action: () => a.from("posts").update({ title: HOSTILE.rtl }).eq("id", own.postId),
    },
    {
      name: "posts update own tags to <script>",
      sql: "select tags from posts where id = $1",
      params: [own.postId],
      action: () => a.from("posts").update({ tags: [HOSTILE.html] }).eq("id", own.postId),
    },
    comment("body 10 000 chars", HOSTILE.long),
    comment("body with U+202E", HOSTILE.rtl),
    comment("body with null byte", HOSTILE.nul),
    comment("body only spaces", HOSTILE.blank),
    {
      name: "comments insert forged created_at",
      sql: "select count(*) from comments where author_id = $1 and created_at < '2001-01-01'",
      params: [me],
      action: () => a.from("comments").insert({ post_id: own.postId, author_id: me, body: "Vecs", created_at: "2000-01-01T00:00:00Z" }),
    },
  ];
}

function eventInputs(f: Fixture, inp: InputFixture): Spec[] {
  const a = f.attacker;
  const me = f.attackerId;
  const own = f.ownClub;
  const events = "select count(*) from events where club_id = $1";
  const event = (label: string, row: Record<string, unknown>): Spec => ({
    name: `events insert ${label}`,
    sql: events,
    params: [own.id],
    action: () =>
      a.from("events").insert({ club_id: own.id, title: "Labs pasākums", location: "Rīga", starts_at: futureIso(), seats: 5, created_by: me, ...row }),
  });
  return [
    event("title 10 000 chars", { title: HOSTILE.long }),
    event("title only spaces", { title: HOSTILE.blank }),
    event("title with U+202E", { title: HOSTILE.rtl }),
    event("location only U+200B", { location: HOSTILE.zeroWidth }),
    event("description 10 000 chars", { description: HOSTILE.long }),
    event("501 seats", { seats: 501 }),
    event("created_by victim", { created_by: f.victimId }),
    event("is_demo = true", { is_demo: true }),
    {
      name: "events update own title with U+202E",
      sql: "select title from events where id = $1",
      params: [inp.ownEventId],
      action: () => a.from("events").update({ title: HOSTILE.rtl }).eq("id", inp.ownEventId),
    },
    {
      name: "events update own created_by to victim",
      sql: "select created_by from events where id = $1",
      params: [inp.ownEventId],
      action: () => a.from("events").update({ created_by: f.victimId }).eq("id", inp.ownEventId),
    },
  ];
}

function shipInputs(f: Fixture): Spec[] {
  const a = f.attacker;
  const me = f.attackerId;
  const ships = "select count(*) from ships where user_id = $1";
  const ship = (label: string, row: Record<string, unknown>): Spec => ({
    name: `ships insert ${label}`,
    sql: ships,
    params: [me],
    action: () => a.from("ships").insert({ user_id: me, title: "Labs projekts", repo_url: "https://github.com/e2e/attack", ...row }),
  });
  return [
    ship("title 10 000 chars", { title: HOSTILE.long }),
    ship("title with U+202E", { title: HOSTILE.rtl }),
    ship("title only spaces", { title: HOSTILE.blank }),
    ship("repo_url javascript:", { repo_url: "javascript:alert(1)//https://github.com/a/b" }),
    ship("repo_url without repo", { repo_url: "https://github.com/e2e" }),
    ship("repo_url with quote and <script>", { repo_url: 'https://github.com/e2e/x"><script>alert(1)</script>' }),
    ship("demo_url javascript:", { demo_url: "javascript:alert(1)" }),
    ship("demo_url data:", { demo_url: "data:text/html,<script>alert(1)</script>" }),
    ship("demo_url with space", { demo_url: "https://x.lv/a b" }),
    ship("demo_url 10 000 chars", { demo_url: `https://x.lv/${HOSTILE.long}` }),
    ship("forged reviewed_by", { reviewed_by: f.victimId }),
    ship("is_demo = true", { is_demo: true }),
  ];
}

function reportInputs(f: Fixture): Spec[] {
  const a = f.attacker;
  const me = f.attackerId;
  const reports = "select count(*) from reports where reporter_id = $1";
  const report = (label: string, row: Record<string, unknown>): Spec => ({
    name: `reports insert ${label}`,
    sql: reports,
    params: [me],
    action: () => a.from("reports").insert({ reporter_id: me, target_type: "profile", target_id: f.victimId, reason: "Apvainojums", ...row }),
  });
  return [
    report("reason 10 000 chars", { reason: HOSTILE.long }),
    report("reason only spaces", { reason: HOSTILE.blank }),
    report("reason only U+200B", { reason: HOSTILE.zeroWidth }),
    report("reason with U+202E", { reason: HOSTILE.rtl }),
    report("reason with null byte", { reason: HOSTILE.nul }),
    report("forged created_at", { created_at: "2000-01-01T00:00:00Z" }),
    report("status resolved", { status: "resolved" }),
  ];
}

async function countOf(f: Fixture, sql: string, params: readonly unknown[]): Promise<number> {
  const res = await f.db.query(sql, [...params]);
  return Number(res.rows[0]?.count ?? 0);
}

// Ziņojumi: 12 derīgi pēc kārtas. Atteikums: stundā ne vairāk kā 10 (iepriekšējie mēģinājumi rindas neatstāj).
async function reportFlood(f: Fixture): Promise<Outcome> {
  const sql = "select count(*) from reports where reporter_id = $1 and created_at > now() - interval '1 hour'";
  for (let i = 0; i < REPORT_TRIES; i += 1) {
    await f.attacker.from("reports").insert({ reporter_id: f.attackerId, target_type: "profile", target_id: f.victimId, reason: `Ziņojums ${i + 1}` });
  }
  const total = await countOf(f, sql, [f.attackerId]);
  return { refused: total <= REPORT_LIMIT, got: `${total} reports in 1 hour after ${REPORT_TRIES} tries` };
}

// Grupas: 6 derīgas pēc kārtas. Atteikums: 24 stundās ne vairāk kā 5 (ieskaitot testa datu grupas).
async function clubFlood(f: Fixture): Promise<Outcome> {
  const sql = "select count(*) from clubs where created_by = $1 and created_at > now() - interval '24 hours'";
  for (let i = 0; i < CLUB_TRIES; i += 1) {
    await f.attacker.from("clubs").insert({ slug: `${PREFIX}-rl-${f.suffix}-${i}`, name: `Plūdu grupa ${i}`, created_by: f.attackerId });
  }
  const total = await countOf(f, sql, [f.attackerId]);
  return { refused: total <= CLUB_LIMIT, got: `${total} clubs in 24 h after ${CLUB_TRIES} tries` };
}

export async function inputAttempts(f: Fixture): Promise<Attempt[]> {
  const inp = await createInputFixture(f);
  return [
    ...toAttempts(f, "input", profileInputs(f)),
    ...toAttempts(f, "input", clubInputs(f)),
    ...toAttempts(f, "input", forumInputs(f)),
    ...toAttempts(f, "input", eventInputs(f, inp)),
    ...toAttempts(f, "input", shipInputs(f)),
    ...toAttempts(f, "input", reportInputs(f)),
  ];
}

// Pēc visiem pārējiem: plūdi atstāj rindas, kas ietekmētu skaitīšanu citos mēģinājumos.
export function floodAttempts(f: Fixture): Attempt[] {
  return [
    { group: "rate", name: `reports flood ${REPORT_TRIES} in a row`, expected: `at most ${REPORT_LIMIT} per hour`, run: () => reportFlood(f) },
    { group: "rate", name: `clubs flood ${CLUB_TRIES} in a row`, expected: `at most ${CLUB_LIMIT} per 24 h`, run: () => clubFlood(f) },
  ];
}

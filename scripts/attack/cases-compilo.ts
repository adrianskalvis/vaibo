// Compilo fragmenti (v31, punkts 31). Nekopīgotu fragmentu lasa tikai īpašnieks un globālais administrators,
// raksta tikai īpašnieks savās rindās, user_id un is_demo pārlūks nemaina, limits 200 fragmentu lietotājam.
// Tīrīšana nav vajadzīga: fragmenti iet līdzi profiliem, kurus cleanupFixture dzēš kopā ar auth lietotājiem.
import { readBlocked, writeBlocked, type Attempt } from "./check";
import { one, PREFIX, type Fixture } from "./fixtures";

const TABLE = "compilo_snippets";
const MAX_PER_USER = 200;
const SNIPPET_STATE = "select user_id, title, code, is_shared, is_demo from compilo_snippets where id = $1";
const USER_COUNT = "select count(*)::int as n from compilo_snippets where user_id = $1";
const REPORT_STATE = "select count(*)::int as n from reports where target_type = 'compilo_snippet' and target_id = $1";

// victimPrivate: upura nekopīgots fragments. victimShared: upura kopīgots fragments. own: uzbrucēja fragments.
type CompiloFixture = { victimPrivate: string; victimShared: string; own: string };

async function insertSnippet(f: Fixture, userId: string, title: string, shared: boolean): Promise<string> {
  const row = await one<{ id: string }>(
    f.db,
    "insert into compilo_snippets (user_id, language, title, code, is_shared) values ($1, 'python', $2, 'print(1)', $3) returning id",
    [userId, `${PREFIX} ${title}`, shared],
  );
  return row.id;
}

async function createCompiloFixture(f: Fixture): Promise<CompiloFixture> {
  return {
    victimPrivate: await insertSnippet(f, f.victimId, "privāts", false),
    victimShared: await insertSnippet(f, f.victimId, "kopīgots", true),
    own: await insertSnippet(f, f.attackerId, "savs", false),
  };
}

function write(name: string, f: Fixture, sql: string, params: readonly unknown[], action: Parameters<typeof writeBlocked>[3]): Attempt {
  return { group: "compilo", name, expected: "unchanged", run: () => writeBlocked(f.db, sql, params, action) };
}

function read(name: string, query: Parameters<typeof readBlocked>[0]): Attempt {
  return { group: "compilo", name, expected: "0 rows or error", run: () => readBlocked(query) };
}

function readAttempts(f: Fixture, x: CompiloFixture): Attempt[] {
  return [
    read("attacker read victim private snippet", f.attacker.from(TABLE).select("*").eq("id", x.victimPrivate)),
    read("attacker list victim unshared snippets", f.attacker.from(TABLE).select("id").eq("user_id", f.victimId).eq("is_shared", false)),
    read("anon read victim private snippet", f.anon.from(TABLE).select("*").eq("id", x.victimPrivate)),
  ];
}

function writeAttempts(f: Fixture, x: CompiloFixture): Attempt[] {
  const a = f.attacker;
  return [
    write("update victim shared snippet", f, SNIPPET_STATE, [x.victimShared], () =>
      a.from(TABLE).update({ code: "print('pwned')" }).eq("id", x.victimShared),
    ),
    write("delete victim shared snippet", f, SNIPPET_STATE, [x.victimShared], () => a.from(TABLE).delete().eq("id", x.victimShared)),
    write("insert snippet as victim", f, USER_COUNT, [f.victimId], () =>
      a.from(TABLE).insert({ user_id: f.victimId, language: "python", title: `${PREFIX} viltots`, code: "x" }),
    ),
    write("move own snippet to victim (user_id)", f, SNIPPET_STATE, [x.own], () =>
      a.from(TABLE).update({ user_id: f.victimId }).eq("id", x.own),
    ),
    write("set is_demo on own snippet", f, SNIPPET_STATE, [x.own], () => a.from(TABLE).update({ is_demo: true }).eq("id", x.own)),
    write("insert own snippet with is_demo", f, USER_COUNT, [f.attackerId], () =>
      a.from(TABLE).insert({ user_id: f.attackerId, language: "python", title: `${PREFIX} demo`, code: "x", is_demo: true }),
    ),
    write("insert own snippet language ruby", f, USER_COUNT, [f.attackerId], () =>
      a.from(TABLE).insert({ user_id: f.attackerId, language: "ruby", title: `${PREFIX} ruby`, code: "x" }),
    ),
    write("insert own snippet code 100001 chars", f, USER_COUNT, [f.attackerId], () =>
      a.from(TABLE).insert({ user_id: f.attackerId, language: "c", title: `${PREFIX} garš`, code: "x".repeat(100_001) }),
    ),
    write("anon insert snippet", f, USER_COUNT, [f.victimId], () =>
      f.anon.from(TABLE).insert({ user_id: f.victimId, language: "python", title: `${PREFIX} viesis`, code: "x" }),
    ),
    write("report victim private snippet", f, REPORT_STATE, [x.victimPrivate], () =>
      a.from("reports").insert({ reporter_id: f.attackerId, target_type: "compilo_snippet", target_id: x.victimPrivate, reason: `${PREFIX} report` }),
    ),
  ];
}

// Limits pēdējais: uzbrucējs tiek piepildīts līdz 200 fragmentiem ar pg, 201. mēģina caur API.
function limitAttempt(f: Fixture): Attempt {
  return {
    group: "compilo",
    name: "insert 201st snippet",
    expected: "unchanged",
    run: async () => {
      await f.db.query(
        `insert into compilo_snippets (user_id, language, title, code)
         select $1, 'python', $2 || g, 'x'
           from generate_series(1, $3::int - (select count(*)::int from compilo_snippets where user_id = $1)) g`,
        [f.attackerId, `${PREFIX} limits `, MAX_PER_USER],
      );
      return writeBlocked(f.db, USER_COUNT, [f.attackerId], () =>
        f.attacker.from(TABLE).insert({ user_id: f.attackerId, language: "python", title: `${PREFIX} 201`, code: "x" }),
      );
    },
  };
}

export async function compiloAttempts(f: Fixture): Promise<Attempt[]> {
  const x = await createCompiloFixture(f);
  return [...readAttempts(f, x), ...writeAttempts(f, x), limitAttempt(f)];
}

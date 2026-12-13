// Demo klase (BACKLOG 13): privāta klases grupa "Programmēšana 2. kurss" ar skolotāju, 9 skolēniem, 6 uzdevumiem
// (nokavēts, rīt, pēc 3 dienām, bez termiņa, no Classroom, vakar beidzies) un iesniegumiem visos 4 statusos.
// Viss ar is_demo. `npm run demo:reset` to izdzēš (delete_demo_data: iesniegumi, uzdevumi, grupa; SQL statusi kopā ar
// demo profiliem, compilo_sql_status.user_id on delete cascade).
// Atkārtota palaišana vispirms izdzēš iepriekšējo demo klasi. Atsevišķi: `npm run demo:class`.
import type { Client } from "pg";

const CLASS_SLUG = "programmesana-2-kurss";
const CLASS_NAME = "Programmēšana 2. kurss";
const CLASS_DESCRIPTION = "Demo klase: uzdevumi, iesniegumi un vērtējumi.";
const TEACHER = "sintakses_sandis";
const STUDENTS = [
  "python_pupa", "regex_rihards", "css_cirka", "json_jete", "lapu_lauma",
  "sql_selga", "typescript_tija", "konsoles_kate", "debug_dainis",
] as const;
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

type DemoAssignment = {
  key: string;
  title: string;
  description: string;
  dueInMs: number | null;
  link?: string;
  classroom?: { courseId: string; workId: string; link: string };
};

const ASSIGNMENTS: readonly DemoAssignment[] = [
  { key: "flex", title: "Mājaslapa ar Flexbox", dueInMs: -3 * DAY_MS,
    description: "Uztaisi vienas lapas portfolio ar galveni, 3 kartītēm un kājeni. Izkārtojums tikai ar Flexbox.",
    link: "https://developer.mozilla.org/en-US/docs/Learn/CSS/CSS_layout/Flexbox" },
  { key: "calc", title: "Kalkulators JavaScript", dueInMs: -1 * DAY_MS,
    description: "Kalkulators ar 4 darbībām un pogu C. Dalīšana ar nulli rāda paziņojumu, nevis Infinity." },
  { key: "python", title: "Python: saraksti un vārdnīcas", dueInMs: 20 * HOUR_MS,
    description: "Uzraksti programmu, kas no teksta saskaita katra vārda biežumu un izdrukā 5 biežākos." },
  { key: "sql", title: "SQL: JOIN vaicājumi", dueInMs: 3 * DAY_MS,
    description: "Tabulām skoleni un atzimes uzraksti 3 vaicājumus: INNER JOIN, LEFT JOIN un vidējā atzīme katram." },
  { key: "git", title: "Git zari un pull request", dueInMs: null,
    description: "Izveido zaru, izdari 2 komitus un atver pull request savā repozitorijā. Iesniedz saiti." },
  { key: "algo", title: "Algoritmu kontroldarbs", dueInMs: 5 * DAY_MS,
    description: "Uzdevums no Google Classroom. Atver saiti un pildi tur.",
    classroom: { courseId: "demo-kurss-2", workId: "demo-801", link: "https://classroom.google.com/c/ZGVtby1rdXJzcy0y/a/ZGVtby04MDE/details" } },
];

type DemoSubmission = { assignment: string; student: (typeof STUDENTS)[number]; body: string; link?: string;
  grade?: string; feedback?: string };

// Statusi: graded (flex, calc), submitted (flex, python, git), late (flex un calc bez iesnieguma), not_started (sql, algo).
const SUBMISSIONS: readonly DemoSubmission[] = [
  { assignment: "flex", student: "python_pupa", body: "Gatavs, kartītes sarindojas arī telefonā.", link: "https://github.com/python-pupa/portfolio",
    grade: "8", feedback: "Labi. Kājene telefonā pārklāj pēdējo kartīti, pamēģini flex-wrap." },
  { assignment: "flex", student: "css_cirka", body: "Pievienoju arī tumšo režīmu.", link: "https://github.com/css-cirka/flexbox-lapa",
    grade: "10", feedback: "Izcili. Tumšais režīms ir labs papildinājums." },
  { assignment: "flex", student: "lapu_lauma", body: "Lapa par manu suni, bet ar Flexbox.", link: "https://github.com/lapu-lauma/suns",
    grade: "7", feedback: "Galvene nav centrēta. Pārbaudi justify-content." },
  { assignment: "flex", student: "json_jete", body: "Iesniedzu ar nelielu kavējumu, atvainojos.", link: "https://github.com/json-jete/flex" },
  { assignment: "flex", student: "typescript_tija", body: "Uztaisīju ar TypeScript un Vite.", link: "https://github.com/ts-tija/portfolio" },
  { assignment: "calc", student: "regex_rihards", body: "Dalīšana ar nulli rāda paziņojumu.", link: "https://github.com/regex-rihards/calc",
    grade: "9", feedback: "Strādā pareizi. Pogas C vietā varētu būt arī Backspace." },
  { assignment: "calc", student: "konsoles_kate", body: "Kods ar console.log atkļūdošanai, to izņemšu.", link: "https://github.com/konsoles-kate/kalkulators" },
  { assignment: "python", student: "sql_selga", body: "Izmantoju collections.Counter.", link: "https://github.com/sql-selga/vardi" },
  { assignment: "python", student: "debug_dainis", body: "Gatavs, pievienoju arī testus." },
  { assignment: "python", student: "python_pupa", body: "Mana pirmā programma ar vārdnīcu!" },
  { assignment: "git", student: "typescript_tija", body: "Pull request ir atvērts.", link: "https://github.com/ts-tija/portfolio/pull/1" },
];

// Compilo SQL statuss (v39): skolotāja lapā /g/<klase>/sql divi skolēni jau ir sākuši SQL uzdevumu.
const SQL_STATUSES: readonly { student: (typeof STUDENTS)[number]; tables: unknown[]; queries: string[] }[] = [
  { student: "sql_selga",
    tables: [
      { name: "skoleni", columns: [
        { name: "id", type: "integer", pk: true, fk: null },
        { name: "vards", type: "text", pk: false, fk: null }] },
      { name: "atzimes", columns: [
        { name: "id", type: "integer", pk: true, fk: null },
        { name: "skolens_id", type: "integer", pk: false, fk: "skoleni.id" },
        { name: "atzime", type: "integer", pk: false, fk: null }] },
    ],
    queries: [
      "select s.vards, avg(a.atzime) from skoleni s left join atzimes a on a.skolens_id = s.id group by s.vards;",
      "select s.vards, a.atzime from skoleni s inner join atzimes a on a.skolens_id = s.id;",
    ] },
  { student: "debug_dainis",
    tables: [
      { name: "skoleni", columns: [
        { name: "id", type: "integer", pk: true, fk: null },
        { name: "vards", type: "text", pk: false, fk: null }] },
    ],
    queries: ["insert into skoleni (id, vards) values (1, 'Dainis');", "create table skoleni (id integer primary key, vards text);"] },
];

export type ClassCounts = { clubs: number; members: number; assignments: number; submissions: number; graded: number;
  sqlStatuses: number };

async function userIds(db: Client, handles: readonly string[]): Promise<Map<string, string>> {
  const res = await db.query<{ id: string; username: string }>(
    "select id, username from profiles where is_demo and username = any($1::text[])",
    [[...handles]],
  );
  const ids = new Map(res.rows.map((r) => [r.username, r.id]));
  const missing = handles.filter((h) => !ids.has(h));
  if (missing.length > 0) throw new Error(`Nav demo lietotāju: ${missing.join(", ")}. Vispirms npm run demo:seed.`);
  return ids;
}

export async function seedClass(db: Client, now = Date.now()): Promise<ClassCounts> {
  const ids = await userIds(db, [TEACHER, ...STUDENTS]);
  const teacher = ids.get(TEACHER)!;
  await db.query("delete from clubs where slug = $1 and is_demo", [CLASS_SLUG]);

  const club = await db.query<{ id: string }>(
    `insert into clubs (slug, name, description, kind, visibility, color, interests, is_demo, created_by, created_at)
     values ($1, $2, $3, 'class', 'private', 'plume', '{web,python}', true, $4, $5) returning id`,
    [CLASS_SLUG, CLASS_NAME, CLASS_DESCRIPTION, teacher, new Date(now - 40 * DAY_MS)],
  );
  const clubId = club.rows[0].id;
  for (const [i, handle] of STUDENTS.entries()) {
    await db.query("insert into club_members (club_id, user_id, role, joined_at) values ($1, $2, 'member', $3)", [
      clubId, ids.get(handle), new Date(now - (35 - i) * DAY_MS),
    ]);
  }

  const assignmentIds = new Map<string, { id: string; due: number | null }>();
  for (const [i, a] of ASSIGNMENTS.entries()) {
    const due = a.dueInMs === null ? null : now + a.dueInMs;
    const res = await db.query<{ id: string }>(
      `insert into assignments (club_id, title, description, due_at, link_url, created_by, created_at, updated_at, source,
                                classroom_course_id, classroom_work_id, classroom_link, is_demo)
       values ($1, $2, $3, $4, $5, $6, $7, $7, $8, $9, $10, $11, true) returning id`,
      [clubId, a.title, a.description, due === null ? null : new Date(due), a.link ?? null, teacher,
        new Date(now - (14 - i) * DAY_MS), a.classroom ? "classroom" : "vaibo",
        a.classroom?.courseId ?? null, a.classroom?.workId ?? null, a.classroom?.link ?? null],
    );
    assignmentIds.set(a.key, { id: res.rows[0].id, due });
  }

  for (const [i, s] of SUBMISSIONS.entries()) {
    const a = assignmentIds.get(s.assignment)!;
    const submittedAt = new Date((a.due ?? now) - (i + 2) * HOUR_MS);
    const graded = s.grade !== undefined;
    await db.query(
      `insert into assignment_submissions (assignment_id, user_id, body, link_url, submitted_at, updated_at,
                                           grade, feedback, graded_by, graded_at, is_demo)
       values ($1, $2, $3, $4, $5, $5, $6, $7, $8, $9, true)`,
      [a.id, ids.get(s.student), s.body, s.link ?? null, submittedAt,
        s.grade ?? null, s.feedback ?? null, graded ? teacher : null, graded ? new Date(now - 6 * HOUR_MS) : null],
    );
  }

  for (const st of SQL_STATUSES) {
    await db.query(
      `insert into compilo_sql_status (user_id, tables, queries, updated_at, is_demo)
       values ($1, $2::jsonb, $3::jsonb, $4, true)
       on conflict (user_id) do update
         set tables = excluded.tables, queries = excluded.queries, updated_at = excluded.updated_at, is_demo = true`,
      [ids.get(st.student), JSON.stringify(st.tables), JSON.stringify(st.queries), new Date(now - 2 * HOUR_MS)],
    );
  }

  const counts = await db.query<ClassCounts>(
    `select 1 as clubs,
            (select count(*)::int from club_members where club_id = $1) as members,
            (select count(*)::int from assignments where club_id = $1) as assignments,
            (select count(*)::int from assignment_submissions s join assignments a on a.id = s.assignment_id where a.club_id = $1) as submissions,
            (select count(*)::int from assignment_submissions s join assignments a on a.id = s.assignment_id
              where a.club_id = $1 and s.graded_at is not null) as graded,
            (select count(*)::int from compilo_sql_status q join club_members m on m.user_id = q.user_id
              where m.club_id = $1 and q.is_demo) as "sqlStatuses"`,
    [clubId],
  );
  return counts.rows[0];
}

async function main(): Promise<void> {
  const { connectDb, describeError } = await import("./env");
  const db = await connectDb();
  try {
    await db.query("begin");
    const c = await seedClass(db);
    await db.query("commit");
    console.log(`Demo klase: ${c.clubs} grupa, ${c.members} biedri, ${c.assignments} uzdevumi, ${c.submissions} iesniegumi (${c.graded} novērtēti), ${c.sqlStatuses} SQL statusi`);
  } catch (err) {
    await db.query("rollback");
    console.error(`Kļūda: ${describeError(err)}`);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}

if (require.main === module) void main();

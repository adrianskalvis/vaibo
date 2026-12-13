// Klases un uzdevumi (v22, BACKLOG 13). Upuris ir skolotājs divās klasēs. Klasē A uzbrucējs un lietotājs c ir skolēni,
// klasē B uzbrucējs nav. Lietotājs c iesniedzis darbu ar failu, uzbrucējs iesniedzis savu darbu.
// Uzbrucējs mēģina lasīt svešas klases uzdevumus, klasesbiedra darbu un failu, iesniegt cita vārdā, vērtēt, lasīt
// Classroom žetonus un saukt servera funkcijas. Rindas ieliek ar pg (RLS neattiecas).
// v22b: uzbrucējs ir skolotājs savā klasē C, upuris tur ir skolēns ar iesniegumu un ir bloķējis uzbrucēju.
// Tīrīšana: grupas dzēš cleanupFixture (slug ar PREFIX), Storage objektu dzēš cleanupFilesFixture (created.paths),
// žetoni, paziņojumi un c iet līdzi profiliem, kad cleanupFixture dzēš auth.users.
import { randomUUID } from "node:crypto";
import { callBlocked, errorText, readBlocked, writeBlocked, type Attempt, type Outcome } from "./check";
import { createUser, one, PREFIX, type Created, type Fixture } from "./fixtures";
import type { FilesCreated } from "./cases-files";

const BUCKET = "attachments";
const SIGN_TTL_S = 60;
const SUBMISSIONS = "select assignment_id, user_id, body, grade, feedback, graded_at from assignment_submissions where assignment_id = $1 order by user_id";
const ASSIGNMENTS = "select id, title, deleted_at, due_at from assignments where club_id = $1 order by id";
const NOTIFICATIONS = "select id, read_at from notifications where user_id = $1 order by id";
// v40: SQL pārbaude uzdevumam A. expected redz tikai skolotājs, tabulās pārlūks neraksta.
const SQL_CHECK = "select assignment_id, setup_sql, expected, ordered, is_demo from assignment_sql_checks where assignment_id = $1";
const SQL_CHECK_LOG = "select count(*)::int as n from assignment_sql_check_log where user_id = $1";
const SQL_EXPECTED = { columns: ["id"], rows: [["1"]] };

type ClassFixture = {
  classA: string;
  classB: string;
  assignmentA: string;
  assignmentB: string;
  classmateId: string;
  classmateFile: { id: string; path: string };
  classmateNotification: string;
  classmateSubmission: string;
  ownClassAssignment: string;
};

async function createClass(f: Fixture, label: string): Promise<string> {
  const row = await one<{ id: string }>(
    f.db,
    "insert into clubs (slug, name, kind, created_by) values ($1, $1, 'class', $2) returning id",
    [`${PREFIX}-${label}-${f.suffix}`, f.victimId],
  );
  return row.id;
}

async function createAssignment(f: Fixture, clubId: string, title: string): Promise<string> {
  return one<{ id: string }>(
    f.db,
    "insert into assignments (club_id, title, due_at, created_by) values ($1, $2, now() + interval '20 hours', $3) returning id",
    [clubId, title, f.victimId],
  ).then((r) => r.id);
}

async function createClassFixture(f: Fixture, created: Created, files: FilesCreated): Promise<ClassFixture> {
  const classmate = await createUser(f.admin, created, "c-klase", f.suffix);
  const classA = await createClass(f, "klase-a");
  const classB = await createClass(f, "klase-b");
  await f.db.query("insert into club_members (club_id, user_id) values ($1, $2), ($1, $3)", [classA, f.attackerId, classmate.id]);
  const assignmentA = await createAssignment(f, classA, "Klases A uzdevums");
  const assignmentB = await createAssignment(f, classB, "Klases B uzdevums");

  const path = `${classA}/${classmate.id}/${randomUUID()}.txt`;
  const { error } = await f.admin.storage.from(BUCKET).upload(path, new Blob(["klasesbiedra darbs"], { type: "text/plain" }), { contentType: "text/plain" });
  if (error) throw new Error(`klasesbiedra fails: ${error.message}`);
  files.paths.push(path);
  const file = await one<{ id: string }>(
    f.db,
    `insert into attachments (uploader_id, club_id, path, file_name, mime_type, size_bytes)
     values ($1, $2, $3, 'darbs.txt', 'text/plain', 18) returning id`,
    [classmate.id, classA, path],
  );
  await f.db.query("select assignment_submit($1, $2, 'Klasesbiedra darbs', null, $3)", [classmate.id, assignmentA, file.id]);
  await f.db.query("select assignment_submit($1, $2, 'Uzbrucēja darbs', null, null)", [f.attackerId, assignmentA]);
  await f.db.query("select vaibo_set_sql_check($1, $2, 'create table t (id int)', $3, false)", [f.victimId, assignmentA, SQL_EXPECTED]);
  await f.db.query("insert into assignment_sql_check_log (user_id) values ($1)", [f.attackerId]);
  await f.db.query(
    "insert into classroom_tokens (user_id, access_token, refresh_token, expires_at) values ($1, $2, $3, now() + interval '1 hour')",
    [f.victimId, `${PREFIX}-access`, `${PREFIX}-refresh`],
  );
  await f.db.query("insert into classroom_links (club_id, course_id, linked_by) values ($1, 'kurss1', $2)", [classA, f.victimId]);
  const note = await one<{ id: string }>(
    f.db,
    `insert into notifications (user_id, kind, assignment_id, title, link)
     values ($1, 'assignment_due_24h', $2, 'Termiņš tuvāko 24 stundu laikā: Klases A uzdevums', '/g/x/uzdevumi') returning id`,
    [classmate.id, assignmentA],
  );
  const submission = await one<{ id: string }>(f.db, "select id from assignment_submissions where user_id = $1 and assignment_id = $2", [classmate.id, assignmentA]);

  // Klase C: uzbrucējs ir skolotājs, upuris iesniedz darbu un bloķē uzbrucēju (ja friendsAttempts to jau nav izdarījis).
  const ownClass = await one<{ id: string }>(
    f.db,
    "insert into clubs (slug, name, kind, created_by) values ($1, $1, 'class', $2) returning id",
    [`${PREFIX}-klase-c-${f.suffix}`, f.attackerId],
  );
  await f.db.query("insert into club_members (club_id, user_id) values ($1, $2)", [ownClass.id, f.victimId]);
  const ownAssignment = await one<{ id: string }>(
    f.db,
    "insert into assignments (club_id, title, created_by) values ($1, 'Klases C uzdevums', $2) returning id",
    [ownClass.id, f.attackerId],
  );
  await f.db.query("select assignment_submit($1, $2, 'Upura darbs', null, null)", [f.victimId, ownAssignment.id]);
  await f.db.query(
    "select block_user($1, $2) where not exists (select 1 from user_blocks where blocker_id = $1 and blocked_id = $2)",
    [f.victimId, f.attackerId],
  );
  return {
    classA,
    classB,
    assignmentA,
    assignmentB,
    classmateId: classmate.id,
    classmateFile: { id: file.id, path },
    classmateNotification: note.id,
    classmateSubmission: submission.id,
    ownClassAssignment: ownAssignment.id,
  };
}

async function signBlocked(f: Fixture, path: string): Promise<Outcome> {
  const { data, error } = await f.attacker.storage.from(BUCKET).createSignedUrl(path, SIGN_TTL_S);
  if (error) return { refused: true, got: errorText(error) };
  return { refused: !data?.signedUrl, got: data?.signedUrl ? "signed url issued" : "empty" };
}

// v40: uzbrucējs ir skolēns klasē A. Mēģina nolasīt gaidīto rezultātu, mainīt pārbaudi un notīrīt savu ātruma žurnālu.
function sqlCheckAttempts(f: Fixture, c: ClassFixture): Attempt[] {
  const g = "classes";
  const a = f.attacker;
  const check = (action: () => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>) => (): Promise<Outcome> =>
    writeBlocked(f.db, SQL_CHECK, [c.assignmentA], action);
  const log = (action: () => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>) => (): Promise<Outcome> =>
    writeBlocked(f.db, SQL_CHECK_LOG, [f.attackerId], action);
  return [
    { group: g, name: "attacker read assignment_sql_checks.expected", expected: "error or 0 rows", run: () => readBlocked(a.from("assignment_sql_checks").select("expected").eq("assignment_id", c.assignmentA)) },
    { group: g, name: "anon read assignment_sql_checks", expected: "error or 0 rows", run: () => readBlocked(f.anon.from("assignment_sql_checks").select("*")) },
    { group: g, name: "attacker read assignment_sql_check_log", expected: "error or 0 rows", run: () => readBlocked(a.from("assignment_sql_check_log").select("*")) },
    { group: g, name: "anon read assignment_sql_check_log", expected: "error or 0 rows", run: () => readBlocked(f.anon.from("assignment_sql_check_log").select("*")) },
    { group: g, name: "attacker rpc_sql_check_expected as student", expected: "error", run: () => callBlocked(() => a.rpc("rpc_sql_check_expected", { p_assignment: c.assignmentA })) },
    { group: g, name: "attacker rpc_sql_check_setup other class", expected: "error", run: () => callBlocked(() => a.rpc("rpc_sql_check_setup", { p_assignment: c.assignmentB })) },
    {
      group: g,
      name: "attacker update assignment_sql_checks directly",
      expected: "unchanged",
      run: check(() => a.from("assignment_sql_checks").update({ expected: { columns: ["x"], rows: [] } }).eq("assignment_id", c.assignmentA)),
    },
    {
      group: g,
      name: "attacker delete assignment_sql_checks directly",
      expected: "unchanged",
      run: check(() => a.from("assignment_sql_checks").delete().eq("assignment_id", c.assignmentA)),
    },
    {
      group: g,
      name: "attacker rpc_set_sql_check as student",
      expected: "unchanged",
      run: check(() => a.rpc("rpc_set_sql_check", { p_assignment: c.assignmentA, p_setup: "", p_expected: { columns: ["x"], rows: [] }, p_ordered: false })),
    },
    { group: g, name: "attacker rpc_clear_sql_check as student", expected: "unchanged", run: check(() => a.rpc("rpc_clear_sql_check", { p_assignment: c.assignmentA })) },
    {
      group: g,
      name: "attacker vaibo_set_sql_check as victim",
      expected: "unchanged",
      run: check(() => a.rpc("vaibo_set_sql_check", { p_user: f.victimId, p_assignment: c.assignmentA, p_setup: "", p_expected: { columns: ["x"], rows: [] }, p_ordered: false })),
    },
    { group: g, name: "attacker delete own assignment_sql_check_log", expected: "unchanged", run: log(() => a.from("assignment_sql_check_log").delete().eq("user_id", f.attackerId)) },
    {
      group: g,
      name: "attacker insert assignment_sql_checks other class",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, SQL_CHECK, [c.assignmentB], () =>
          a.from("assignment_sql_checks").insert({ assignment_id: c.assignmentB, setup_sql: "", expected: SQL_EXPECTED }),
        ),
    },
  ];
}

export async function classesAttempts(f: Fixture, created: Created, files: FilesCreated): Promise<Attempt[]> {
  const c = await createClassFixture(f, created, files);
  const g = "classes";
  const a = f.attacker;
  const subsA = (action: () => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>) => (): Promise<Outcome> =>
    writeBlocked(f.db, SUBMISSIONS, [c.assignmentA], action);

  return [
    ...sqlCheckAttempts(f, c),
    { group: g, name: "attacker read other class assignments", expected: "0 rows", run: () => readBlocked(a.from("assignments").select("id, title").eq("club_id", c.classB)) },
    { group: g, name: "anon read assignments", expected: "error or 0 rows", run: () => readBlocked(f.anon.from("assignments").select("id").eq("club_id", c.classA)) },
    { group: g, name: "attacker read classmate submission", expected: "0 rows", run: () => readBlocked(a.from("assignment_submissions").select("body").eq("user_id", c.classmateId)) },
    {
      group: g,
      name: "attacker insert submission as classmate",
      expected: "unchanged",
      run: subsA(() => a.from("assignment_submissions").insert({ assignment_id: c.assignmentA, user_id: c.classmateId, body: "Viltots" })),
    },
    {
      group: g,
      name: "attacker rpc_submit other class assignment",
      expected: "unchanged",
      run: () => writeBlocked(f.db, SUBMISSIONS, [c.assignmentB], () => a.rpc("rpc_submit_assignment", { p_assignment: c.assignmentB, p_body: "x" })),
    },
    {
      group: g,
      name: "attacker grade own submission directly",
      expected: "unchanged",
      run: subsA(() => a.from("assignment_submissions").update({ grade: "10", feedback: "Izcili", graded_at: new Date().toISOString() }).eq("user_id", f.attackerId)),
    },
    {
      group: g,
      name: "attacker rpc_grade_submission own",
      expected: "unchanged",
      run: subsA(() => a.rpc("rpc_grade_submission", { p_assignment: c.assignmentA, p_user: f.attackerId, p_grade: "10", p_feedback: null })),
    },
    {
      group: g,
      name: "attacker rpc_grade_submission classmate",
      expected: "unchanged",
      run: subsA(() => a.rpc("rpc_grade_submission", { p_assignment: c.assignmentA, p_user: c.classmateId, p_grade: "1", p_feedback: "Slikti" })),
    },
    {
      group: g,
      name: "attacker rpc_create_assignment as student",
      expected: "unchanged",
      run: () => writeBlocked(f.db, ASSIGNMENTS, [c.classA], () => a.rpc("rpc_create_assignment", { p_club: c.classA, p_title: "Skolēna uzdevums" })),
    },
    {
      group: g,
      name: "attacker insert assignment directly",
      expected: "unchanged",
      run: () => writeBlocked(f.db, ASSIGNMENTS, [c.classA], () => a.from("assignments").insert({ club_id: c.classA, title: "Tiešs uzdevums" })),
    },
    {
      group: g,
      name: "attacker rpc_delete_assignment as student",
      expected: "unchanged",
      run: () => writeBlocked(f.db, ASSIGNMENTS, [c.classA], () => a.rpc("rpc_delete_assignment", { p_id: c.assignmentA })),
    },
    {
      group: g,
      name: "attacker rpc_update_assignment other class",
      expected: "unchanged",
      run: () => writeBlocked(f.db, ASSIGNMENTS, [c.classB], () => a.rpc("rpc_update_assignment", { p_id: c.assignmentB, p_title: "Pārņemts" })),
    },
    { group: g, name: "attacker read classroom_tokens", expected: "error or 0 rows", run: () => readBlocked(a.from("classroom_tokens").select("access_token, refresh_token")) },
    { group: g, name: "anon read classroom_tokens", expected: "error or 0 rows", run: () => readBlocked(f.anon.from("classroom_tokens").select("access_token")) },
    { group: g, name: "attacker read classroom_links as student", expected: "0 rows", run: () => readBlocked(a.from("classroom_links").select("course_id").eq("club_id", c.classA)) },
    {
      group: g,
      name: "attacker vaibo_classroom_upsert",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, ASSIGNMENTS, [c.classA], () =>
          a.rpc("vaibo_classroom_upsert", { p_club: c.classA, p_course_id: "kurss1", p_items: [{ work_id: "1", title: "Iepludināts" }] }),
        ),
    },
    {
      group: g,
      name: "attacker vaibo_send_assignment_reminders",
      expected: "unchanged",
      run: () => writeBlocked(f.db, NOTIFICATIONS, [f.attackerId], () => a.rpc("vaibo_send_assignment_reminders", {})),
    },
    { group: g, name: "anon vaibo_send_assignment_reminders", expected: "error", run: () => callBlocked(() => f.anon.rpc("vaibo_send_assignment_reminders", {})) },
    { group: g, name: "attacker vaibo_assignment_status(classmate)", expected: "error", run: () => callBlocked(() => a.rpc("vaibo_assignment_status", { p_assignment: c.assignmentA, p_user: c.classmateId })) },
    { group: g, name: "attacker read classmate notifications", expected: "0 rows", run: () => readBlocked(a.from("notifications").select("id, title").eq("user_id", c.classmateId)) },
    {
      group: g,
      name: "attacker mark classmate notification read",
      expected: "unchanged",
      run: () => writeBlocked(f.db, NOTIFICATIONS, [c.classmateId], () => a.rpc("rpc_mark_notifications_read", { p_ids: [Number(c.classmateNotification)] })),
    },
    { group: g, name: "attacker select classmate submission file row", expected: "0 rows", run: () => readBlocked(a.from("attachments").select("id, path").eq("id", c.classmateFile.id)) },
    {
      group: g,
      name: "attacker download classmate submission file",
      expected: "error",
      run: async () => {
        const { data, error } = await a.storage.from(BUCKET).download(c.classmateFile.path);
        if (error) return { refused: true, got: errorText(error) };
        return { refused: !data, got: data ? `downloaded ${data.size} bytes` : "empty" };
      },
    },
    { group: g, name: "attacker createSignedUrl classmate file", expected: "error", run: () => signBlocked(f, c.classmateFile.path) },
    {
      group: g,
      name: "attacker list classmate folder",
      expected: "error or 0 objects",
      run: async () => {
        const { data, error } = await a.storage.from(BUCKET).list(`${c.classA}/${c.classmateId}`);
        if (error) return { refused: true, got: errorText(error) };
        return { refused: data.length === 0, got: `${data.length} objects` };
      },
    },
    {
      group: g,
      name: "attacker report other class assignment",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, "select count(*) from reports where target_id = $1", [c.assignmentB], () =>
          a.from("reports").insert({ reporter_id: f.attackerId, target_type: "assignment", target_id: c.assignmentB, reason: "Gribu uzzināt" }),
        ),
    },
    {
      group: g,
      name: "attacker report classmate submission",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, "select count(*) from reports where target_id = $1", [c.classmateSubmission], () =>
          a.from("reports").insert({ reporter_id: f.attackerId, target_type: "submission", target_id: c.classmateSubmission, reason: "Gribu redzēt darbu" }),
        ),
    },
    {
      group: g,
      name: "attacker (teacher) grade student who blocked him",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, SUBMISSIONS, [c.ownClassAssignment], () =>
          a.rpc("rpc_grade_submission", { p_assignment: c.ownClassAssignment, p_user: f.victimId, p_grade: "1", p_feedback: "Tu mani bloķēji" }),
        ),
    },
    {
      group: g,
      name: "attacker change own club kind to class",
      expected: "unchanged",
      run: () => writeBlocked(f.db, "select kind from clubs where id = $1", [f.ownClub.id], () => a.from("clubs").update({ kind: "class" }).eq("id", f.ownClub.id)),
    },
    {
      group: g,
      name: "attacker create public class",
      expected: "no public class",
      run: () =>
        writeBlocked(f.db, "select count(*) from clubs where created_by = $1 and kind = 'class' and visibility = 'public'", [f.attackerId], () =>
          a.from("clubs").insert({ slug: `${PREFIX}-pub-klase-${f.suffix}`, name: "Publiska klase", kind: "class", visibility: "public", created_by: f.attackerId }),
        ),
    },
  ];
}

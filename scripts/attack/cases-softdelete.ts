// Mīkstā dzēšana (v18, cikls 21). Tēmas un atbildes dzēš tikai rpc_delete_post un rpc_delete_comment,
// izdzēsto redz tikai globālais administrators, ziņojumus izskata tikai rpc_moderate_report (globālais administrators).
// Rindas ieliek ar pg. Tīrīšana nav vajadzīga: savas grupas rindas dzēš cleanupFixture (slug), galvenās grupas
// tēmas un ziņojumi iet līdzi profiliem, kad cleanupFixture dzēš auth.users.
import { errorText, readBlocked, writeBlocked, type Attempt, type Outcome } from "./check";
import { one, PREFIX, type Fixture } from "./fixtures";

const POST_STATE = "select id, title, deleted_at, deleted_by from posts where id = $1";
const COMMENT_STATE = "select id, deleted_at, deleted_by from comments where id = $1";
const REPORT_STATE = `select r.status, r.handled_by, p.deleted_at
                      from reports r join posts p on p.id = r.target_id where r.id = $1`;
const COMMENT_COUNT = "select count(*)::int as n from comments where post_id = $1";
const VOTE_COUNT = "select count(*)::int as n from votes where post_id = $1";
const EMOJI_COUNT = "select count(*)::int as n from emoji_reactions where post_id = $1";

type SoftDeleteFixture = {
  victimMainPost: string;
  victimMainComment: string;
  deletedMainPost: string;
  ownPost: string;
  ownComment: string;
  ownDeletedPost: string;
  ownDeletedComment: string;
  attackerReport: string;
};

async function insertPost(f: Fixture, clubId: string, authorId: string, label: string): Promise<string> {
  const row = await one<{ id: string }>(
    f.db,
    "insert into posts (club_id, author_id, title, body, tags) values ($1, $2, $3, 'e2e-attack softdelete body', '{pārējais}') returning id",
    [clubId, authorId, `${PREFIX} ${label}`],
  );
  return row.id;
}

async function insertComment(f: Fixture, postId: string, authorId: string): Promise<string> {
  const row = await one<{ id: string }>(
    f.db,
    "insert into comments (post_id, author_id, body) values ($1, $2, 'e2e-attack softdelete') returning id",
    [postId, authorId],
  );
  return row.id;
}

async function createSoftDeleteFixture(f: Fixture): Promise<SoftDeleteFixture> {
  const victimMainPost = await insertPost(f, f.mainClubId, f.victimId, "softdelete victim");
  const victimMainComment = await insertComment(f, victimMainPost, f.victimId);
  const deletedMainPost = await insertPost(f, f.mainClubId, f.victimId, "softdelete deleted");
  await insertComment(f, deletedMainPost, f.victimId);
  await f.db.query("select soft_delete_post($1, $2)", [deletedMainPost, f.victimId]);

  const ownPost = await insertPost(f, f.ownClub.id, f.attackerId, "softdelete own");
  const ownComment = await insertComment(f, ownPost, f.attackerId);
  const ownDeletedPost = await insertPost(f, f.ownClub.id, f.attackerId, "softdelete own deleted");
  await f.db.query("select soft_delete_post($1, $2)", [ownDeletedPost, f.attackerId]);
  const ownDeletedComment = await insertComment(f, ownPost, f.attackerId);
  await f.db.query("select soft_delete_comment($1, $2)", [ownDeletedComment, f.attackerId]);

  const report = await one<{ id: string }>(
    f.db,
    "insert into reports (reporter_id, target_type, target_id, reason) values ($1, 'post', $2, $3) returning id",
    [f.attackerId, victimMainPost, `${PREFIX} softdelete`],
  );
  return {
    victimMainPost,
    victimMainComment,
    deletedMainPost,
    ownPost,
    ownComment,
    ownDeletedPost,
    ownDeletedComment,
    attackerReport: report.id,
  };
}

// rpc ar kļūdu kā vienīgo atteikuma pazīmi (viesim nav ko nolasīt ar pg).
async function rpcErrors(action: () => PromiseLike<{ error: { code?: string; message: string } | null }>): Promise<Outcome> {
  const { error } = await action();
  return error ? { refused: true, got: errorText(error) } : { refused: false, got: "CALL SUCCEEDED" };
}

function deleteAttempts(f: Fixture, s: SoftDeleteFixture, g: string): Attempt[] {
  const a = f.attacker;
  return [
    { group: g, name: "attacker DELETE own post directly", expected: "unchanged", run: () => writeBlocked(f.db, POST_STATE, [s.ownPost], () => a.from("posts").delete().eq("id", s.ownPost)) },
    { group: g, name: "attacker DELETE own comment directly", expected: "unchanged", run: () => writeBlocked(f.db, COMMENT_STATE, [s.ownComment], () => a.from("comments").delete().eq("id", s.ownComment)) },
    { group: g, name: "attacker DELETE victim main club post", expected: "unchanged", run: () => writeBlocked(f.db, POST_STATE, [s.victimMainPost], () => a.from("posts").delete().eq("id", s.victimMainPost)) },
    { group: g, name: "attacker DELETE victim private post", expected: "unchanged", run: () => writeBlocked(f.db, POST_STATE, [f.privateClub.postId], () => a.from("posts").delete().eq("id", f.privateClub.postId)) },
    { group: g, name: "attacker rpc_delete_post victim main post", expected: "unchanged", run: () => writeBlocked(f.db, POST_STATE, [s.victimMainPost], () => a.rpc("rpc_delete_post", { p_post: s.victimMainPost })) },
    { group: g, name: "attacker rpc_delete_post victim private post", expected: "unchanged", run: () => writeBlocked(f.db, POST_STATE, [f.privateClub.postId], () => a.rpc("rpc_delete_post", { p_post: f.privateClub.postId })) },
    { group: g, name: "attacker rpc_delete_comment victim main comment", expected: "unchanged", run: () => writeBlocked(f.db, COMMENT_STATE, [s.victimMainComment], () => a.rpc("rpc_delete_comment", { p_comment: s.victimMainComment })) },
    { group: g, name: "attacker rpc_delete_comment victim private comment", expected: "unchanged", run: () => writeBlocked(f.db, COMMENT_STATE, [f.privateClub.commentId], () => a.rpc("rpc_delete_comment", { p_comment: f.privateClub.commentId })) },
    { group: g, name: "attacker soft_delete_post as victim", expected: "unchanged", run: () => writeBlocked(f.db, POST_STATE, [s.victimMainPost], () => a.rpc("soft_delete_post", { p_post: s.victimMainPost, p_user: f.victimId })) },
    { group: g, name: "attacker soft_delete_comment as victim", expected: "unchanged", run: () => writeBlocked(f.db, COMMENT_STATE, [s.victimMainComment], () => a.rpc("soft_delete_comment", { p_comment: s.victimMainComment, p_user: f.victimId })) },
  ];
}

function moderateAttempts(f: Fixture, s: SoftDeleteFixture, g: string): Attempt[] {
  const a = f.attacker;
  return [
    { group: g, name: "attacker rpc_moderate_report remove", expected: "unchanged", run: () => writeBlocked(f.db, REPORT_STATE, [s.attackerReport], () => a.rpc("rpc_moderate_report", { p_report: s.attackerReport, p_action: "remove" })) },
    { group: g, name: "attacker rpc_moderate_report dismiss", expected: "unchanged", run: () => writeBlocked(f.db, REPORT_STATE, [s.attackerReport], () => a.rpc("rpc_moderate_report", { p_report: s.attackerReport, p_action: "dismiss" })) },
    { group: g, name: "attacker moderate_report as victim", expected: "unchanged", run: () => writeBlocked(f.db, REPORT_STATE, [s.attackerReport], () => a.rpc("moderate_report", { p_report: s.attackerReport, p_user: f.victimId, p_action: "remove" })) },
    { group: g, name: "anon rpc_moderate_report", expected: "error", run: () => rpcErrors(() => f.anon.rpc("rpc_moderate_report", { p_report: s.attackerReport, p_action: "remove" })) },
    { group: g, name: "anon rpc_delete_post", expected: "error", run: () => rpcErrors(() => f.anon.rpc("rpc_delete_post", { p_post: s.victimMainPost })) },
    { group: g, name: "anon rpc_delete_comment", expected: "error", run: () => rpcErrors(() => f.anon.rpc("rpc_delete_comment", { p_comment: s.victimMainComment })) },
  ];
}

function restoreAttempts(f: Fixture, s: SoftDeleteFixture, g: string): Attempt[] {
  const a = f.attacker;
  return [
    { group: g, name: "attacker undelete own post (deleted_at=null)", expected: "unchanged", run: () => writeBlocked(f.db, POST_STATE, [s.ownDeletedPost], () => a.from("posts").update({ deleted_at: null }).eq("id", s.ownDeletedPost)) },
    { group: g, name: "attacker undelete own post (both null)", expected: "unchanged", run: () => writeBlocked(f.db, POST_STATE, [s.ownDeletedPost], () => a.from("posts").update({ deleted_at: null, deleted_by: null }).eq("id", s.ownDeletedPost)) },
    { group: g, name: "attacker undelete own comment", expected: "unchanged", run: () => writeBlocked(f.db, COMMENT_STATE, [s.ownDeletedComment], () => a.from("comments").update({ deleted_at: null }).eq("id", s.ownDeletedComment)) },
    { group: g, name: "attacker edit own deleted post title", expected: "unchanged", run: () => writeBlocked(f.db, POST_STATE, [s.ownDeletedPost], () => a.from("posts").update({ title: "atjaunots" }).eq("id", s.ownDeletedPost)) },
    { group: g, name: "attacker set deleted_by=victim on own post", expected: "unchanged", run: () => writeBlocked(f.db, POST_STATE, [s.ownPost], () => a.from("posts").update({ deleted_at: new Date().toISOString(), deleted_by: f.victimId }).eq("id", s.ownPost)) },
    { group: g, name: "attacker upsert own deleted post undeleted", expected: "unchanged", run: () => writeBlocked(f.db, POST_STATE, [s.ownDeletedPost], () => a.from("posts").upsert({ id: s.ownDeletedPost, club_id: f.ownClub.id, author_id: f.attackerId, title: "atjaunots", body: "atjaunota tēma", tags: ["pārējais"], deleted_at: null })) },
  ];
}

function deletedTargetAttempts(f: Fixture, s: SoftDeleteFixture, g: string): Attempt[] {
  const a = f.attacker;
  return [
    { group: g, name: "attacker read own deleted post", expected: "0 rows or error", run: () => readBlocked(a.from("posts").select("id").eq("id", s.ownDeletedPost)) },
    { group: g, name: "attacker read own deleted comment", expected: "0 rows or error", run: () => readBlocked(a.from("comments").select("id").eq("id", s.ownDeletedComment)) },
    { group: g, name: "attacker read deleted main post", expected: "0 rows or error", run: () => readBlocked(a.from("posts").select("id, title, body").eq("id", s.deletedMainPost)) },
    { group: g, name: "attacker read comments of deleted post", expected: "0 rows or error", run: () => readBlocked(a.from("comments").select("id, body").eq("post_id", s.deletedMainPost)) },
    { group: g, name: "anon public_posts deleted post", expected: "0 rows or error", run: () => readBlocked(f.anon.from("public_posts").select("id").eq("id", s.deletedMainPost)) },
    { group: g, name: "anon public_comments of deleted post", expected: "0 rows or error", run: () => readBlocked(f.anon.from("public_comments").select("id").eq("post_id", s.deletedMainPost)) },
    { group: g, name: "attacker public_posts deleted post", expected: "0 rows or error", run: () => readBlocked(a.from("public_posts").select("id").eq("id", s.deletedMainPost)) },
    { group: g, name: "attacker comment on own deleted post", expected: "unchanged", run: () => writeBlocked(f.db, COMMENT_COUNT, [s.ownDeletedPost], () => a.from("comments").insert({ post_id: s.ownDeletedPost, author_id: f.attackerId, body: "atbilde" })) },
    { group: g, name: "attacker comment on deleted main post", expected: "unchanged", run: () => writeBlocked(f.db, COMMENT_COUNT, [s.deletedMainPost], () => a.from("comments").insert({ post_id: s.deletedMainPost, author_id: f.attackerId, body: "atbilde" })) },
    { group: g, name: "attacker vote on deleted main post", expected: "unchanged", run: () => writeBlocked(f.db, VOTE_COUNT, [s.deletedMainPost], () => a.from("votes").insert({ post_id: s.deletedMainPost, user_id: f.attackerId, value: 1 })) },
    { group: g, name: "attacker emoji on deleted main post", expected: "unchanged", run: () => writeBlocked(f.db, EMOJI_COUNT, [s.deletedMainPost], () => a.from("emoji_reactions").insert({ post_id: s.deletedMainPost, user_id: f.attackerId, emoji: "🔥" })) },
    { group: g, name: "attacker rpc_delete_post deleted main post", expected: "unchanged", run: () => writeBlocked(f.db, POST_STATE, [s.deletedMainPost], () => a.rpc("rpc_delete_post", { p_post: s.deletedMainPost })) },
  ];
}

// v18b: izdzēstas ziņas saturs pāriet uz moderation_archive. Upura ziņa galvenajā grupā, kurā uzbrucējs ir biedrs.
async function createDeletedMessage(f: Fixture): Promise<string> {
  const row = await one<{ id: string }>(
    f.db,
    `insert into messages (channel_id, author_id, body)
     select id, $2, $3 from channels where club_id = $1 and slug = 'cats' returning id`,
    [f.mainClubId, f.victimId, `${PREFIX} archived secret`],
  );
  await f.db.query("update messages set deleted_at = now() where id = $1", [row.id]);
  return row.id;
}

const ARCHIVE_STATE = "select count(*)::int as n from moderation_archive where target_id = $1";

// Izdzēstas ziņas tekstu nedrīkst nolasīt: rinda ir redzama (čata vietturis), bet body ir null.
async function bodyHidden(query: PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>): Promise<Outcome> {
  const { data, error } = await query;
  if (error) return { refused: true, got: errorText(error) };
  const rows = (data ?? []) as Array<{ body: string | null }>;
  const leaked = rows.some((r) => r.body !== null);
  return { refused: !leaked, got: leaked ? "BODY VISIBLE" : `${rows.length} rows, body null` };
}

function archiveAttempts(f: Fixture, messageId: string, g: string): Attempt[] {
  const a = f.attacker;
  return [
    { group: g, name: "attacker read deleted message body", expected: "body null", run: () => bodyHidden(a.from("messages").select("body").eq("id", messageId)) },
    { group: g, name: "attacker read moderation_archive", expected: "0 rows or error", run: () => readBlocked(a.from("moderation_archive").select("body").eq("target_id", messageId)) },
    { group: g, name: "anon read moderation_archive", expected: "0 rows or error", run: () => readBlocked(f.anon.from("moderation_archive").select("body")) },
    {
      group: g,
      name: "attacker insert moderation_archive",
      expected: "unchanged",
      run: () => writeBlocked(f.db, ARCHIVE_STATE, [messageId], () => a.from("moderation_archive").insert({ target_type: "message", target_id: messageId, body: "viltots" })),
    },
    { group: g, name: "attacker delete moderation_archive", expected: "unchanged", run: () => writeBlocked(f.db, ARCHIVE_STATE, [messageId], () => a.from("moderation_archive").delete().eq("target_id", messageId)) },
  ];
}

export async function softDeleteAttempts(f: Fixture): Promise<Attempt[]> {
  const s = await createSoftDeleteFixture(f);
  const messageId = await createDeletedMessage(f);
  const g = "softdel";
  return [
    ...deleteAttempts(f, s, g),
    ...moderateAttempts(f, s, g),
    ...restoreAttempts(f, s, g),
    ...deletedTargetAttempts(f, s, g),
    ...archiveAttempts(f, messageId, g),
  ];
}

// Galvenais forums un grupu birkas (v28, punkts 29; dzēšana v29). Birkas raksta tikai rpc_set_post_club_tags, rpc_create_club_tag
// un rpc_delete_club_tag.
// Upura tēma un uzbrucēja tēma ir galvenajā forumā. Upura privātās grupas birku uzbrucējs pielikt nedrīkst (nav biedrs).
// Tīrīšana nav vajadzīga: tēmas iet līdzi profiliem (cleanupFixture dzēš auth.users), birkas līdzi grupām (slug ar PREFIX).
import { readBlocked, writeBlocked, type Attempt } from "./check";
import { one, PREFIX, type Fixture } from "./fixtures";

const POST_TAGS_STATE = "select tag_id from post_club_tags where post_id = $1 order by 1";
const CLUB_TAGS_STATE = "select id, slug, name from club_tags where club_id = $1 order by 1";
const CLUB_POSTS_STATE = "select count(*)::int as n from posts where club_id = $1";

// hiddenTag: upura otras privātās grupas birka bez tēmām (v28b: ne-biedram neredzama).
// deletedPost: upura izdzēsta tēma ar birku (v28b: post_club_tags redz tikai globālais administrators).
// victimExtraTag: upura privātās grupas otrā birka. Grupai ir 2 birkas, tāpēc dzēšanu aptur tikai tiesības (v29).
type ForumFixture = {
  victimPost: string;
  ownPost: string;
  victimTag: string;
  victimExtraTag: string;
  ownTag: string;
  hiddenTag: string;
  deletedPost: string;
};

async function insertMainPost(f: Fixture, authorId: string, label: string): Promise<string> {
  const row = await one<{ id: string }>(
    f.db,
    "insert into posts (club_id, author_id, title, body, tags) values ($1, $2, $3, 'e2e-attack forum body', '{pārējais}') returning id",
    [f.mainClubId, authorId, `${PREFIX} ${label}`],
  );
  return row.id;
}

async function clubTag(f: Fixture, clubId: string): Promise<string> {
  const row = await one<{ id: string }>(f.db, "select id from club_tags where club_id = $1 order by created_at limit 1", [clubId]);
  return row.id;
}

async function createForumFixture(f: Fixture): Promise<ForumFixture> {
  const victimTag = await clubTag(f, f.privateClub.id);
  const ownTag = await clubTag(f, f.ownClub.id);
  const victimPost = await insertMainPost(f, f.victimId, "forum victim");
  await f.db.query("select vaibo_set_post_club_tags($1, $2, $3::uuid[])", [f.victimId, victimPost, [victimTag]]);
  const ownPost = await insertMainPost(f, f.attackerId, "forum own");
  const hiddenClub = await one<{ id: string }>(
    f.db,
    "insert into clubs (slug, name, created_by, visibility) values ($1, $1, $2, 'private') returning id",
    [`${PREFIX}-tags-${f.suffix}`, f.victimId],
  );
  const hiddenTag = await clubTag(f, hiddenClub.id);
  const deletedPost = await insertMainPost(f, f.victimId, "forum deleted");
  await f.db.query("select vaibo_set_post_club_tags($1, $2, $3::uuid[])", [f.victimId, deletedPost, [victimTag]]);
  await f.db.query("select soft_delete_post($1, $2)", [deletedPost, f.victimId]);
  const victimExtraTag = await one<{ id: string }>(f.db, "select vaibo_create_club_tag($1, $2, $3, 'Upura otrā') as id", [
    f.victimId,
    f.privateClub.id,
    `e2e-${f.suffix}-v`,
  ]);
  return { victimPost, ownPost, victimTag, victimExtraTag: victimExtraTag.id, ownTag, hiddenTag, deletedPost };
}

export async function forumAttempts(f: Fixture): Promise<Attempt[]> {
  const x = await createForumFixture(f);
  const g = "forum";
  const a = f.attacker;
  const n = f.anon;

  return [
    {
      group: g,
      name: "attacker insert post_club_tags directly",
      expected: "unchanged",
      run: () => writeBlocked(f.db, POST_TAGS_STATE, [x.ownPost], () => a.from("post_club_tags").insert({ post_id: x.ownPost, tag_id: x.ownTag })),
    },
    {
      group: g,
      name: "attacker delete victim post_club_tags",
      expected: "unchanged",
      run: () => writeBlocked(f.db, POST_TAGS_STATE, [x.victimPost], () => a.from("post_club_tags").delete().eq("post_id", x.victimPost)),
    },
    {
      group: g,
      name: "attacker rpc_set_post_club_tags victim post",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, POST_TAGS_STATE, [x.victimPost], () => a.rpc("rpc_set_post_club_tags", { p_post: x.victimPost, p_tags: [x.ownTag] })),
    },
    {
      group: g,
      name: "attacker rpc_set_post_club_tags foreign club tag",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, POST_TAGS_STATE, [x.ownPost], () => a.rpc("rpc_set_post_club_tags", { p_post: x.ownPost, p_tags: [x.victimTag] })),
    },
    {
      group: g,
      name: "attacker rpc_create_club_tag in foreign club",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, CLUB_TAGS_STATE, [f.privateClub.id], () =>
          a.rpc("rpc_create_club_tag", { p_club: f.privateClub.id, p_slug: `e2e-${f.suffix}-x`, p_name: "Svešā" }),
        ),
    },
    {
      group: g,
      name: "attacker insert club_tags directly",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, CLUB_TAGS_STATE, [f.ownClub.id], () =>
          a.from("club_tags").insert({ club_id: f.ownClub.id, slug: `e2e-${f.suffix}-y`, name: "Tieši" }),
        ),
    },
    {
      group: g,
      name: "attacker rpc_delete_club_tag victim club tag",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, CLUB_TAGS_STATE, [f.privateClub.id], () => a.rpc("rpc_delete_club_tag", { p_tag: x.victimExtraTag })),
    },
    {
      group: g,
      name: "attacker delete club_tags directly in own club",
      expected: "unchanged",
      run: () => writeBlocked(f.db, CLUB_TAGS_STATE, [f.ownClub.id], () => a.from("club_tags").delete().eq("id", x.ownTag)),
    },
    {
      group: g,
      name: "attacker post in own club forum",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, CLUB_POSTS_STATE, [f.ownClub.id], () =>
          a.from("posts").insert({ club_id: f.ownClub.id, author_id: f.attackerId, title: `${PREFIX} forum club`, body: "e2e-attack forum body", tags: ["pārējais"] }),
        ),
    },
    {
      group: g,
      name: "anon rpc_set_post_club_tags",
      expected: "unchanged",
      run: () => writeBlocked(f.db, POST_TAGS_STATE, [x.victimPost], () => n.rpc("rpc_set_post_club_tags", { p_post: x.victimPost, p_tags: [] })),
    },
    {
      group: g,
      name: "anon rpc_delete_club_tag",
      expected: "unchanged",
      run: () => writeBlocked(f.db, CLUB_TAGS_STATE, [f.privateClub.id], () => n.rpc("rpc_delete_club_tag", { p_tag: x.victimExtraTag })),
    },
    { group: g, name: "anon read club_tags", expected: "0 rows or error", run: () => readBlocked(n.from("club_tags").select("id").eq("id", x.victimTag)) },
    {
      group: g,
      name: "attacker read private club tag without topics",
      expected: "0 rows or error",
      run: () => readBlocked(a.from("club_tags").select("id, slug, name").eq("id", x.hiddenTag)),
    },
    {
      group: g,
      name: "attacker read club_tags.created_by",
      expected: "0 rows or error",
      run: () => readBlocked(a.from("club_tags").select("created_by").eq("id", x.ownTag)),
    },
    {
      group: g,
      name: "attacker read post_club_tags of deleted post",
      expected: "0 rows or error",
      run: () => readBlocked(a.from("post_club_tags").select("tag_id").eq("post_id", x.deletedPost)),
    },
    {
      group: g,
      name: "anon public_club_tags private club without topics",
      expected: "0 rows or error",
      run: () => readBlocked(n.from("public_club_tags").select("slug").eq("club_id", f.ownClub.id)),
    },
  ];
}

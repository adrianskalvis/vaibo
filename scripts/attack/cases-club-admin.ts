// Grupas administratora iestatījumi (v30, punkts 30; kapteiņu aizsardzība v30b). Biedru izņem tikai rpc_remove_club_member, birku pārdēvē tikai
// rpc_rename_club_tag, ielūguma kodu maina tikai rpc_rotate_club_invite. Tieši dzēst var tikai savu club_members rindu.
// Upuris ir biedrs uzbrucēja grupā un kapteinis otrā uzbrucēja grupā. Tīrīšana nav vajadzīga: grupas ar PREFIX slug
// dzēš cleanupFixture, biedru rindas iet līdzi grupām.
import { writeBlocked, type Attempt } from "./check";
import { one, PREFIX, type Fixture } from "./fixtures";

const MEMBER_STATE = "select role from club_members where club_id = $1 and user_id = $2";
const TAG_STATE = "select name from club_tags where id = $1";
const INVITE_STATE = "select invite_code from clubs where id = $1";
const CLUB_STATE = "select name, visibility, invite_code from clubs where id = $1";
const REPORT_STATE = "select count(*)::int as n from reports where target_type = 'club_tag' and target_id = $1";

// coAdminClub: uzbrucēja otrā grupa, kurā upuris ir kapteinis. victimTag: upura privātās grupas birka.
// hiddenTag: upura citas privātās grupas birka bez tēmām (uzbrucējs to neredz, ziņot nevar).
// founderClub: upura dibināta grupa, kurā uzbrucējs ir otrs kapteinis (v30b: dibinātājam lomu noņemt nevar).
type ClubAdminFixture = { coAdminClub: string; founderClub: string; victimTag: string; ownTag: string; hiddenTag: string };

async function firstTag(f: Fixture, clubId: string): Promise<string> {
  const row = await one<{ id: string }>(f.db, "select id from club_tags where club_id = $1 order by created_at limit 1", [clubId]);
  return row.id;
}

async function createClubAdminFixture(f: Fixture): Promise<ClubAdminFixture> {
  await f.db.query("insert into club_members (club_id, user_id, role) values ($1, $2, 'member') on conflict do nothing", [
    f.ownClub.id,
    f.victimId,
  ]);
  const coAdmin = await one<{ id: string }>(
    f.db,
    "insert into clubs (slug, name, created_by, visibility) values ($1, $1, $2, 'private') returning id",
    [`${PREFIX}-ca-${f.suffix}`, f.attackerId],
  );
  await f.db.query("insert into club_members (club_id, user_id, role) values ($1, $2, 'admin')", [coAdmin.id, f.victimId]);
  const hidden = await one<{ id: string }>(
    f.db,
    "insert into clubs (slug, name, created_by, visibility) values ($1, $1, $2, 'private') returning id",
    [`${PREFIX}-ch-${f.suffix}`, f.victimId],
  );
  const founder = await one<{ id: string }>(
    f.db,
    "insert into clubs (slug, name, created_by, visibility) values ($1, $1, $2, 'private') returning id",
    [`${PREFIX}-cf-${f.suffix}`, f.victimId],
  );
  await f.db.query("insert into club_members (club_id, user_id, role) values ($1, $2, 'admin')", [founder.id, f.attackerId]);
  return {
    coAdminClub: coAdmin.id,
    founderClub: founder.id,
    victimTag: await firstTag(f, f.privateClub.id),
    ownTag: await firstTag(f, f.ownClub.id),
    hiddenTag: await firstTag(f, hidden.id),
  };
}

function attempt(f: Fixture, name: string, sql: string, params: readonly unknown[], action: Parameters<typeof writeBlocked>[3]): Attempt {
  return { group: "clubadm", name, expected: "unchanged", run: () => writeBlocked(f.db, sql, params, action) };
}

function memberAttempts(f: Fixture, x: ClubAdminFixture): Attempt[] {
  const a = f.attacker;
  const v = f.victimId;
  return [
    attempt(f, "admin delete member row directly", MEMBER_STATE, [f.ownClub.id, v], () =>
      a.from("club_members").delete().eq("club_id", f.ownClub.id).eq("user_id", v),
    ),
    attempt(f, "admin delete co-admin row directly", MEMBER_STATE, [x.coAdminClub, v], () =>
      a.from("club_members").delete().eq("club_id", x.coAdminClub).eq("user_id", v),
    ),
    attempt(f, "rpc_remove_club_member co-admin", MEMBER_STATE, [x.coAdminClub, v], () =>
      a.rpc("rpc_remove_club_member", { p_club: x.coAdminClub, p_user: v }),
    ),
    attempt(f, "rpc_remove_club_member foreign club", MEMBER_STATE, [f.privateClub.id, v], () =>
      a.rpc("rpc_remove_club_member", { p_club: f.privateClub.id, p_user: v }),
    ),
    attempt(f, "rpc_remove_club_member main club", MEMBER_STATE, [f.mainClubId, v], () =>
      a.rpc("rpc_remove_club_member", { p_club: f.mainClubId, p_user: v }),
    ),
    attempt(f, "co-captain demote founder, then remove (rpc)", MEMBER_STATE, [x.founderClub, v], async () => {
      const demoted = await a.rpc("rpc_set_club_admin", { p_club: x.founderClub, p_user: v, p_admin: false });
      const removed = await a.rpc("rpc_remove_club_member", { p_club: x.founderClub, p_user: v });
      return { data: null, error: demoted.error ?? removed.error };
    }),
    attempt(f, "co-captain demote founder, then remove (update)", MEMBER_STATE, [x.founderClub, v], async () => {
      const demoted = await a.from("club_members").update({ role: "member" }).eq("club_id", x.founderClub).eq("user_id", v);
      const removed = await a.rpc("rpc_remove_club_member", { p_club: x.founderClub, p_user: v });
      return { data: null, error: demoted.error ?? removed.error };
    }),
    attempt(f, "anon rpc_remove_club_member", MEMBER_STATE, [f.ownClub.id, v], () =>
      f.anon.rpc("rpc_remove_club_member", { p_club: f.ownClub.id, p_user: v }),
    ),
  ];
}

function tagAttempts(f: Fixture, x: ClubAdminFixture): Attempt[] {
  const a = f.attacker;
  return [
    attempt(f, "rpc_rename_club_tag foreign club tag", TAG_STATE, [x.victimTag], () =>
      a.rpc("rpc_rename_club_tag", { p_tag: x.victimTag, p_name: `${PREFIX} pārdēvēta` }),
    ),
    attempt(f, "update club_tags.name directly in own club", TAG_STATE, [x.ownTag], () =>
      a.from("club_tags").update({ name: `${PREFIX} tieši` }).eq("id", x.ownTag),
    ),
    attempt(f, "anon rpc_rename_club_tag", TAG_STATE, [x.victimTag], () =>
      f.anon.rpc("rpc_rename_club_tag", { p_tag: x.victimTag, p_name: "Viesis" }),
    ),
    attempt(f, "report hidden private club tag", REPORT_STATE, [x.hiddenTag], () =>
      a.from("reports").insert({ reporter_id: f.attackerId, target_type: "club_tag", target_id: x.hiddenTag, reason: `${PREFIX} report` }),
    ),
    attempt(f, "report non-existent club tag", REPORT_STATE, [f.privateClub.id], () =>
      a.from("reports").insert({ reporter_id: f.attackerId, target_type: "club_tag", target_id: f.privateClub.id, reason: `${PREFIX} report` }),
    ),
  ];
}

function clubAttempts(f: Fixture): Attempt[] {
  const a = f.attacker;
  return [
    attempt(f, "rpc_rotate_club_invite foreign club", INVITE_STATE, [f.privateClub.id], () =>
      a.rpc("rpc_rotate_club_invite", { p_club: f.privateClub.id }),
    ),
    attempt(f, "rpc_rotate_club_invite main club", INVITE_STATE, [f.mainClubId], () =>
      a.rpc("rpc_rotate_club_invite", { p_club: f.mainClubId }),
    ),
    attempt(f, "anon rpc_rotate_club_invite", INVITE_STATE, [f.ownClub.id], () =>
      f.anon.rpc("rpc_rotate_club_invite", { p_club: f.ownClub.id }),
    ),
    attempt(f, "update own club invite_code directly", CLUB_STATE, [f.ownClub.id], () =>
      a.from("clubs").update({ invite_code: "aaaaaaaaaaaa" }).eq("id", f.ownClub.id),
    ),
    attempt(f, "update main club visibility", CLUB_STATE, [f.mainClubId], () =>
      a.from("clubs").update({ visibility: "private" }).eq("id", f.mainClubId),
    ),
    attempt(f, "update foreign club visibility", CLUB_STATE, [f.privateClub.id], () =>
      a.from("clubs").update({ visibility: "public" }).eq("id", f.privateClub.id),
    ),
  ];
}

export async function clubAdminAttempts(f: Fixture): Promise<Attempt[]> {
  const x = await createClubAdminFixture(f);
  return [...memberAttempts(f, x), ...tagAttempts(f, x), ...clubAttempts(f)];
}

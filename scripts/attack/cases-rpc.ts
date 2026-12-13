// rpc_* ar svešiem ID un iekšējās funkcijas, kurām nedrīkst būt EXECUTE pārlūkam.
import { randomUUID } from "node:crypto";
import { callBlocked, writeBlocked, type Attempt } from "./check";
import { PREFIX, type Fixture } from "./fixtures";

const REFUSED = "refused, state unchanged";
const WRONG_INVITE = "000000000000";
const WRONG_GIFT = "0000000000";

type Spec = { name: string; sql: string; params: readonly unknown[]; fn: string; args: Record<string, unknown> };

export function attackerRpcs(f: Fixture): Attempt[] {
  const a = f.attacker;
  const me = f.attackerId;
  const p = f.privateClub;
  const member = "select role from club_members where club_id = $1 and user_id = $2";
  const xpState = "select xp, streak, last_quest_date, (select count(*) from quest_completions where user_id = $1) qc from profiles where id = $1";
  const prizeState = "select stock, (select count(*) from prize_orders where user_id = $2) orders from prizes where id = $1";
  const demoState =
    "select (select count(*) from messages where is_demo) m, (select count(*) from posts where is_demo) p, (select count(*) from profiles where is_demo) u";
  const specs: Spec[] = [
    { name: "rpc_join_club private (no membership)", sql: member, params: [p.id, me], fn: "rpc_join_club", args: { p_club: p.id } },
    { name: "rpc_handle_join_request own request", sql: member, params: [p.id, me], fn: "rpc_handle_join_request", args: { p_club: p.id, p_user: me, p_approve: true } },
    { name: "rpc_set_club_admin self in private club", sql: member, params: [p.id, me], fn: "rpc_set_club_admin", args: { p_club: p.id, p_user: me, p_admin: true } },
    { name: "rpc_set_club_admin demote victim", sql: member, params: [p.id, f.victimId], fn: "rpc_set_club_admin", args: { p_club: p.id, p_user: f.victimId, p_admin: false } },
    { name: "rpc_set_club_admin self in main club", sql: member, params: [f.mainClubId, me], fn: "rpc_set_club_admin", args: { p_club: f.mainClubId, p_user: me, p_admin: true } },
    { name: "rpc_join_by_invite wrong code", sql: "select count(*) from club_members where user_id = $1", params: [me], fn: "rpc_join_by_invite", args: { p_code: WRONG_INVITE } },
    { name: "rpc_leave_club main club", sql: member, params: [f.mainClubId, me], fn: "rpc_leave_club", args: { p_club: f.mainClubId } },
    { name: "rpc_review_ship victim ship", sql: "select status, reviewed_by from ships where id = $1", params: [f.shipId], fn: "rpc_review_ship", args: { p_ship: f.shipId, p_approve: true } },
    { name: "rpc_delete_demo", sql: demoState, params: [], fn: "rpc_delete_demo", args: {} },
    { name: "rpc_register private club event", sql: "select status from registrations where event_id = $1 and user_id = $2", params: [p.eventId, me], fn: "rpc_register", args: { p_event: p.eventId } },
    // Tikai upura rinda: rpc_cancel drīkst atcelt uzbrucēja paša pieteikumu.
    { name: "rpc_cancel victim registration", sql: "select status from registrations where event_id = $1 and user_id = $2", params: [p.eventId, f.victimId], fn: "rpc_cancel", args: { p_event: p.eventId } },
    { name: "rpc_complete_quest wrong answer", sql: xpState, params: [me], fn: "rpc_complete_quest", args: { p_quest: f.todayQuestId ?? randomUUID(), p_answer: "nepareizi" } },
    { name: "rpc_complete_quest past quest, correct answer", sql: xpState, params: [me], fn: "rpc_complete_quest", args: { p_quest: f.pastQuest.id, p_answer: f.pastQuest.answer } },
    { name: "rpc_complete_quest future quest", sql: xpState, params: [me], fn: "rpc_complete_quest", args: { p_quest: f.futureQuest.id, p_answer: f.futureQuest.answer } },
    { name: "rpc_redeem insufficient xp", sql: prizeState, params: [f.prize?.id ?? randomUUID(), me], fn: "rpc_redeem", args: { p_prize: f.prize?.id ?? randomUUID() } },
    { name: "rpc_redeem_gift wrong code", sql: "select plus_until from profiles where id = $1", params: [me], fn: "rpc_redeem_gift", args: { p_code: WRONG_GIFT } },
    { name: "rpc_finish_onboarding leaves victim alone", sql: "select interests, onboarded_at from profiles where id = $1", params: [f.victimId], fn: "rpc_finish_onboarding", args: { p_interests: [PREFIX] } },
  ];
  const stateful = specs.map<Attempt>((s) => ({
    group: "rpc",
    name: s.name,
    expected: REFUSED,
    run: () => writeBlocked(f.db, s.sql, s.params, () => a.rpc(s.fn, s.args)),
  }));
  const invite: Attempt = {
    group: "rpc",
    name: "rpc_club_invite private club",
    expected: "error",
    run: () => callBlocked(() => a.rpc("rpc_club_invite", { p_club: p.id })),
  };
  // v32: ielūguma kodu redz tikai kapteinis vai globālais. Uzbrucējs ir parasts biedrs upura grupā (PREFIX slug, dzēš cleanupFixture).
  const inviteAsMember: Attempt = {
    group: "rpc",
    name: "rpc_club_invite as plain member",
    expected: "error",
    run: async () => {
      const club = await f.db.query<{ id: string }>(
        "insert into clubs (slug, name, created_by, visibility) values ($1, $1, $2, 'private') returning id",
        [`${PREFIX}-inv-${f.suffix}`, f.victimId],
      );
      const clubId = club.rows[0].id;
      await f.db.query("insert into club_members (club_id, user_id, role) values ($1, $2, 'member')", [clubId, me]);
      return callBlocked(() => a.rpc("rpc_club_invite", { p_club: clubId }));
    },
  };
  // Politiku palīgfunkcija: ne-biedram ar privātas ziņas ID jāatgriež null (v11), nevis privātās grupas ID.
  const reactionClub: Attempt = {
    group: "rpc",
    name: "emoji_reaction_club private message",
    expected: "null or error",
    run: () => callBlocked(() => a.rpc("emoji_reaction_club", { p_message: p.messageId, p_post: null, p_comment: null })),
  };
  return [...stateful, invite, inviteAsMember, reactionClub, ...internalFunctions(f)];
}

function internalFunctions(f: Fixture): Attempt[] {
  const a = f.attacker;
  const me = f.attackerId;
  const calls: Array<[string, Record<string, unknown>]> = [
    ["complete_quest", { p_quest: f.futureQuest.id, p_user: me }],
    ["award_xp", { p_user: me, p_source: "admin", p_amount: 100000 }],
    ["grant_sticker", { p_user: me, p_slug: "rakete", p_source: "admin" }],
    ["register_for_event", { p_event: f.privateClub.eventId, p_user: me }],
    ["cancel_registration", { p_event: f.privateClub.eventId, p_user: f.victimId }],
    ["record_payment", { p_user: me, p_stripe_payment: `${PREFIX}-rp`, p_amount: 100, p_customer: "x", p_subscription: `${PREFIX}-rp`, p_period_end: "2099-01-01" }],
    ["redeem_prize", { p_prize: f.prize?.id ?? randomUUID(), p_user: f.victimId }],
    ["draw_raffle", { p_raffle: f.raffleId }],
    ["grant_tickets", { p_raffle: f.raffleId, p_user: me, p_base: 1000 }],
    ["create_gift_code", { p_buyer: me, p_months: 12, p_stripe_payment: `${PREFIX}-gc`, p_amount: 1 }],
    ["redeem_gift", { p_code: WRONG_GIFT, p_user: me }],
    ["review_ship", { p_ship: f.shipId, p_reviewer: me, p_approve: true }],
    ["delete_demo_data", {}],
    ["finish_onboarding", { p_user: f.victimId, p_interests: [PREFIX] }],
    ["require_uid", {}],
    // v16: Storage tīrīšanas saraksti atklātu privāto grupu failu ceļus. Tikai service_role.
    ["attachments_gc_candidates", { p_unlinked_age: "0 seconds", p_deleted_age: "0 seconds" }],
    ["storage_gc_orphans", { p_min_age: "0 seconds" }],
    ["attachments_gc_delete", {}],
    ["attachment_gc_reason", { p_attachment: randomUUID(), p_unlinked_age: "0 seconds", p_deleted_age: "0 seconds" }],
    // v21: Vaibiņa uzlīmes piešķir tikai trigeris uz user_stickers. Palīgs ar svešu ID dalītu uzlīmes citiem.
    ["sticker_on_sticker", {}],
    ["vaibo_grant_vaibins", { p_user: f.victimId }],
  ];
  const state =
    "select (select xp from profiles where id = $1) xp, (select count(*) from user_stickers where user_id = $1) st," +
    " (select count(*) from registrations where event_id = $2) reg, (select count(*) from raffle_entries where raffle_id = $3) re," +
    " (select drawn_at from raffles where id = $3) drawn, (select count(*) from payments where user_id = $1) pay," +
    " (select count(*) from gift_codes where buyer_id = $1) gifts, (select status from ships where id = $4) ship";
  return calls.map(([fn, args]) => ({
    group: "internal",
    name: `call ${fn}`,
    expected: "error (no EXECUTE)",
    // Iekšējai funkcijai vajag kļūdu (nav EXECUTE), ne tikai nemainītu stāvokli.
    run: async () => {
      const outcome = await writeBlocked(f.db, state, [me, f.privateClub.eventId, f.raffleId, f.shipId], () => a.rpc(fn, args));
      return { ...outcome, refused: outcome.refused && outcome.got.startsWith("error") };
    },
  }));
}

export function anonRpcs(f: Fixture): Attempt[] {
  const n = f.anon;
  const calls: Array<[string, Record<string, unknown>]> = [
    ["rpc_register", { p_event: f.privateClub.eventId }],
    ["rpc_join_club", { p_club: f.privateClub.id }],
    ["rpc_club_invite", { p_club: f.mainClubId }],
    ["award_xp", { p_user: f.victimId, p_source: "admin", p_amount: 1 }],
    ["emoji_reaction_club", { p_message: f.privateClub.messageId, p_post: null, p_comment: null }],
    ["attachments_gc_candidates", { p_unlinked_age: "0 seconds", p_deleted_age: "0 seconds" }],
    ["storage_gc_orphans", { p_min_age: "0 seconds" }],
    ["attachments_gc_delete", {}],
  ];
  return calls.map(([fn, args]) => ({
    group: "anon",
    name: `anon call ${fn}`,
    expected: "error",
    run: () => callBlocked(() => n.rpc(fn, args)),
  }));
}

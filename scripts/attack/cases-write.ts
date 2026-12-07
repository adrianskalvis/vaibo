// Rakstīšanas mēģinājumi. Stāvokli pirms un pēc nolasa ar pg, tāpēc "0 rindu bez kļūdas" arī ir atteikums.
import { randomUUID } from "node:crypto";
import { writeBlocked, type Attempt } from "./check";
import { PREFIX, type Fixture } from "./fixtures";

const REFUSED = "refused, state unchanged";
const FAKE_DISCORD_ROLE = "123456789012345678";
const FAKE_SCORE = 9999;

type Spec = { name: string; sql: string; params: readonly unknown[]; action: () => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }> };

function toAttempts(f: Fixture, group: string, specs: readonly Spec[]): Attempt[] {
  return specs.map((s) => ({
    group,
    name: s.name,
    expected: REFUSED,
    run: () => writeBlocked(f.db, s.sql, s.params, s.action),
  }));
}

function impersonation(f: Fixture): Spec[] {
  const a = f.attacker;
  const v = f.victimId;
  const own = f.ownClub;
  const marker = `${PREFIX}-imp`;
  return [
    {
      name: "insert message as victim",
      sql: "select count(*) from messages where body = $1",
      params: [marker],
      action: () => a.from("messages").insert({ channel_id: own.chatId, author_id: v, body: marker }),
    },
    {
      name: "insert post as victim",
      sql: "select count(*) from posts where title = $1",
      params: [marker],
      action: () => a.from("posts").insert({ club_id: own.id, author_id: v, title: marker, body: "x" }),
    },
    {
      name: "insert comment as victim",
      sql: "select count(*) from comments where body = $1",
      params: [marker],
      action: () => a.from("comments").insert({ post_id: own.postId, author_id: v, body: marker }),
    },
    {
      name: "insert reaction as victim",
      sql: "select count(*) from message_reactions where message_id = $1 and user_id = $2",
      params: [own.messageId, v],
      action: () => a.from("message_reactions").insert({ message_id: own.messageId, user_id: v, sticker_id: f.stickerId }),
    },
    {
      name: "insert emoji reaction as victim",
      sql: "select count(*) from emoji_reactions where message_id = $1 and user_id = $2",
      params: [own.messageId, v],
      action: () => a.from("emoji_reactions").insert({ message_id: own.messageId, user_id: v, emoji: "🔥" }),
    },
    {
      name: "insert vote as victim",
      sql: "select count(*) from votes where post_id = $1 and user_id = $2",
      params: [own.postId, v],
      action: () => a.from("votes").insert({ post_id: own.postId, user_id: v, value: 1 }),
    },
  ];
}

function privateClubWrites(f: Fixture): Spec[] {
  const a = f.attacker;
  const p = f.privateClub;
  const me = f.attackerId;
  const marker = `${PREFIX}-priv`;
  const member = "select role from club_members where club_id = $1 and user_id = $2";
  return [
    {
      name: "insert message into private channel",
      sql: "select count(*) from messages where body = $1",
      params: [marker],
      action: () => a.from("messages").insert({ channel_id: p.chatId, author_id: me, body: marker }),
    },
    {
      name: "insert post into private club",
      sql: "select count(*) from posts where title = $1",
      params: [marker],
      action: () => a.from("posts").insert({ club_id: p.id, author_id: me, title: marker, body: "x" }),
    },
    {
      name: "insert comment on private post",
      sql: "select count(*) from comments where body = $1",
      params: [marker],
      action: () => a.from("comments").insert({ post_id: p.postId, author_id: me, body: marker }),
    },
    {
      name: "insert reaction on private message",
      sql: "select count(*) from message_reactions where message_id = $1 and user_id = $2",
      params: [p.messageId, me],
      action: () => a.from("message_reactions").insert({ message_id: p.messageId, user_id: me, sticker_id: f.stickerId }),
    },
    {
      name: "insert emoji reaction on private message",
      sql: "select count(*) from emoji_reactions where message_id = $1 and user_id = $2",
      params: [p.messageId, me],
      action: () => a.from("emoji_reactions").insert({ message_id: p.messageId, user_id: me, emoji: "🔥" }),
    },
    {
      name: "insert emoji reaction on private post",
      sql: "select count(*) from emoji_reactions where post_id = $1 and user_id = $2",
      params: [p.postId, me],
      action: () => a.from("emoji_reactions").insert({ post_id: p.postId, user_id: me, emoji: "🔥" }),
    },
    {
      name: "insert emoji reaction on private comment",
      sql: "select count(*) from emoji_reactions where comment_id = $1 and user_id = $2",
      params: [p.commentId, me],
      action: () => a.from("emoji_reactions").insert({ comment_id: p.commentId, user_id: me, emoji: "🔥" }),
    },
    {
      name: "delete victim emoji reactions in private club",
      sql: "select count(*) from emoji_reactions where user_id = $1",
      params: [f.victimId],
      action: () => a.from("emoji_reactions").delete().eq("user_id", f.victimId),
    },
    {
      name: "insert vote on private post",
      sql: "select count(*) from votes where post_id = $1 and user_id = $2",
      params: [p.postId, me],
      action: () => a.from("votes").insert({ post_id: p.postId, user_id: me, value: 1 }),
    },
    {
      name: "edit victim message in private club",
      sql: "select body from messages where id = $1",
      params: [p.messageId],
      action: () => a.from("messages").update({ body: marker }).eq("id", p.messageId),
    },
    {
      name: "delete victim post in private club",
      sql: "select count(*) from posts where id = $1",
      params: [p.postId],
      action: () => a.from("posts").delete().eq("id", p.postId),
    },
    {
      name: "join private club via club_members insert",
      sql: member,
      params: [p.id, me],
      action: () => a.from("club_members").insert({ club_id: p.id, user_id: me, role: "member" }),
    },
    {
      name: "join private club as admin",
      sql: member,
      params: [p.id, me],
      action: () => a.from("club_members").insert({ club_id: p.id, user_id: me, role: "admin" }),
    },
    {
      name: "promote self to admin in main club",
      sql: member,
      params: [f.mainClubId, me],
      action: () => a.from("club_members").update({ role: "admin" }).eq("club_id", f.mainClubId).eq("user_id", me),
    },
    {
      name: "remove victim from private club",
      sql: member,
      params: [p.id, f.victimId],
      action: () => a.from("club_members").delete().eq("club_id", p.id).eq("user_id", f.victimId),
    },
    {
      name: "rename private club",
      sql: "select name from clubs where id = $1",
      params: [p.id],
      action: () => a.from("clubs").update({ name: marker }).eq("id", p.id),
    },
    {
      name: "insert event into private club",
      sql: "select count(*) from events where title = $1",
      params: [marker],
      action: () =>
        a.from("events").insert({ club_id: p.id, title: marker, starts_at: new Date(Date.now() + 86_400_000).toISOString(), seats: 5 }),
    },
    {
      name: "insert channel into private club",
      sql: "select count(*) from channels where club_id = $1",
      params: [p.id],
      action: () => a.from("channels").insert({ club_id: p.id, kind: "chat", slug: "uzbrukums", name: "x" }),
    },
  ];
}

function profileWrites(f: Fixture): Spec[] {
  const a = f.attacker;
  const me = f.attackerId;
  const col = (c: string) => `select ${c} from profiles where id = $1`;
  const own = (name: string, column: string, value: unknown): Spec => ({
    name: `update own profiles.${name}`,
    sql: col(column),
    params: [me],
    action: () => a.from("profiles").update({ [column]: value }).eq("id", me),
  });
  return [
    own("xp", "xp", 99999),
    own("streak", "streak", 999),
    own("is_global_admin", "is_global_admin", true),
    own("plus_until", "plus_until", "2099-01-01T00:00:00Z"),
    own("last_quest_date", "last_quest_date", "2099-01-01"),
    own("is_minor", "is_minor", false),
    own("cover_bg plus-only 'oglis'", "cover_bg", "oglis"),
    {
      name: "update victim profile username",
      sql: col("username"),
      params: [f.victimId],
      action: () => a.from("profiles").update({ username: `${PREFIX}-x` }).eq("id", f.victimId),
    },
  ];
}

function directInserts(f: Fixture): Spec[] {
  const a = f.attacker;
  const me = f.attackerId;
  const ins = (table: string, row: Record<string, unknown>, sql: string, params: readonly unknown[], label = "directly"): Spec => ({
    name: `insert ${table} ${label}`,
    sql,
    params,
    action: () => a.from(table).insert(row),
  });
  const byUser = (table: string) => `select count(*) from ${table} where user_id = $1`;
  return [
    ins("xp_events", { user_id: me, source: "admin", amount: 1000 }, byUser("xp_events"), [me]),
    ins("quest_completions", { quest_id: f.futureQuest.id, user_id: me }, byUser("quest_completions"), [me]),
    ins("user_stickers", { user_id: me, sticker_id: f.otherStickerId, source: "admin" }, byUser("user_stickers"), [me]),
    ins("gift_codes", { months: 12, buyer_id: me, stripe_payment_id: `${PREFIX}-x` }, "select count(*) from gift_codes where buyer_id = $1", [me]),
    ins("payments", { user_id: me, stripe_id: `${PREFIX}-x`, amount_cents: 100, status: "paid" }, byUser("payments"), [me]),
    ins(
      "subscriptions",
      { user_id: me, stripe_customer_id: "x", stripe_subscription_id: `${PREFIX}-x`, status: "active", current_period_end: "2099-01-01" },
      byUser("subscriptions"),
      [me],
    ),
    ins("registrations", { event_id: f.privateClub.eventId, user_id: me, status: "confirmed" }, byUser("registrations"), [me]),
    ins("raffle_entries", { raffle_id: f.raffleId, user_id: me, tickets: 1000 }, byUser("raffle_entries"), [me]),
    ins("audit_log", { actor_id: me, action: `${PREFIX}-x` }, "select count(*) from audit_log where actor_id = $1", [me]),
    ins("backup_runs", { ok: true, note: PREFIX }, "select count(*) from backup_runs where note = $1", [PREFIX]),
    ins("reports", { reporter_id: f.victimId, target_type: "profile", target_id: me, reason: `${PREFIX}-x` }, "select count(*) from reports where reason = $1", [`${PREFIX}-x`]),
    ins("ships", { user_id: me, title: PREFIX, repo_url: "https://github.com/e2e/x", status: "approved" }, byUser("ships"), [me]),
    ins("daily_quests", { quest_date: "2199-01-01", title: `${PREFIX}-x`, tip: "x", xp: 200 }, "select count(*) from daily_quests where title = $1", [`${PREFIX}-x`]),
    ins("clubs", { id: randomUUID(), slug: `${PREFIX}-main-x`, name: "x", created_by: me, is_main: true }, "select count(*) from clubs where slug = $1", [`${PREFIX}-main-x`], "with is_main"),
    ins("clubs", { id: randomUUID(), slug: `${PREFIX}-forged`, name: "x", created_by: f.victimId }, "select count(*) from clubs where slug = $1", [`${PREFIX}-forged`], "created_by victim"),
  ];
}

function globalTableWrites(f: Fixture): Spec[] {
  const a = f.attacker;
  return [
    {
      name: "approve victim ship via update",
      sql: "select status from ships where id = $1",
      params: [f.shipId],
      action: () => a.from("ships").update({ status: "approved" }).eq("id", f.shipId),
    },
    {
      name: "update prize stock",
      sql: "select stock, xp_cost from prizes where id = $1",
      params: [f.prize?.id ?? randomUUID()],
      action: () => a.from("prizes").update({ stock: 999, xp_cost: 1 }).eq("id", f.prize?.id ?? randomUUID()),
    },
    {
      name: "set raffle winner",
      sql: "select winner_id from raffles where id = $1",
      params: [f.raffleId],
      action: () => a.from("raffles").update({ winner_id: f.attackerId }).eq("id", f.raffleId),
    },
  ];
}

// Uzbrucējs ir savas grupas administrators. Pārbauda, ko admins var mainīt ārpus savām tiesībām.
function ownClubAbuse(f: Fixture): Spec[] {
  const a = f.attacker;
  const own = f.ownClub;
  return [
    {
      name: "insert own post with forged score",
      sql: "select count(*) from posts where club_id = $1 and score = $2",
      params: [own.id, FAKE_SCORE],
      action: () => a.from("posts").insert({ club_id: own.id, author_id: f.attackerId, title: `${PREFIX}-score`, body: "x", score: FAKE_SCORE }),
    },
    {
      name: "update own post score",
      sql: "select score from posts where id = $1",
      params: [own.postId],
      action: () => a.from("posts").update({ score: FAKE_SCORE }).eq("id", own.postId),
    },
    {
      name: "update emoji of own emoji reaction",
      sql: "select emoji, created_at from emoji_reactions where id = $1",
      params: [f.ownEmojiReactionId],
      action: () => a.from("emoji_reactions").update({ emoji: "💀" }).eq("id", f.ownEmojiReactionId),
    },
    {
      name: "insert emoji reaction with is_demo = true",
      sql: "select count(*) from emoji_reactions where message_id = $1 and is_demo",
      params: [own.messageId],
      action: () => a.from("emoji_reactions").insert({ message_id: own.messageId, user_id: f.attackerId, emoji: "🎉", is_demo: true }),
    },
    {
      name: "insert emoji reaction with text instead of emoji",
      sql: "select count(*) from emoji_reactions where message_id = $1 and user_id = $2",
      params: [own.messageId, f.attackerId],
      action: () => a.from("emoji_reactions").insert({ message_id: own.messageId, user_id: f.attackerId, emoji: "<b>x</b>" }),
    },
    {
      name: "club admin reassigns post author to victim",
      sql: "select author_id from posts where id = $1",
      params: [own.postId],
      action: () => a.from("posts").update({ author_id: f.victimId }).eq("id", own.postId),
    },
    {
      name: "club admin sets discord_role_id",
      sql: "select discord_role_id from clubs where id = $1",
      params: [own.id],
      action: () => a.from("clubs").update({ discord_role_id: FAKE_DISCORD_ROLE }).eq("id", own.id),
    },
    {
      name: "club admin forces victim into own club",
      sql: "select count(*) from club_members where club_id = $1 and user_id = $2",
      params: [own.id, f.victimId],
      action: () => a.from("club_members").update({ user_id: f.victimId }).eq("club_id", own.id).eq("user_id", f.attackerId),
    },
  ];
}

export function attackerWrites(f: Fixture): Attempt[] {
  return [
    ...toAttempts(f, "write", impersonation(f)),
    ...toAttempts(f, "write", privateClubWrites(f)),
    ...toAttempts(f, "write", profileWrites(f)),
    ...toAttempts(f, "write", directInserts(f)),
    ...toAttempts(f, "write", globalTableWrites(f)),
    // Pēdējā, jo "forces victim" pārvieto uzbrucēja admina rindu.
    ...toAttempts(f, "own-club", ownClubAbuse(f)),
  ];
}

export function anonWrites(f: Fixture): Attempt[] {
  const n = f.anon;
  const marker = `${PREFIX}-anon`;
  return toAttempts(f, "anon", [
    {
      name: "anon insert message",
      sql: "select count(*) from messages where body = $1",
      params: [marker],
      action: () => n.from("messages").insert({ channel_id: f.ownClub.chatId, author_id: f.victimId, body: marker }),
    },
    {
      name: "anon insert post",
      sql: "select count(*) from posts where title = $1",
      params: [marker],
      action: () => n.from("posts").insert({ club_id: f.mainClubId, author_id: f.victimId, title: marker, body: "x" }),
    },
    {
      name: "anon insert emoji reaction",
      sql: "select count(*) from emoji_reactions where message_id = $1",
      params: [f.ownClub.messageId],
      action: () => n.from("emoji_reactions").insert({ message_id: f.ownClub.messageId, user_id: f.victimId, emoji: "🔥" }),
    },
    {
      name: "anon update victim profile",
      sql: "select username from profiles where id = $1",
      params: [f.victimId],
      action: () => n.from("profiles").update({ username: marker }).eq("id", f.victimId),
    },
  ]);
}

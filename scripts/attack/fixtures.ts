// Uzbrukuma testa dati: 2 lietotāji, upura privātā grupa ar saturu, uzbrucēja paša grupa,
// upura privātie ieraksti. Visu izveido ar pg (RLS neattiecas) un izdzēš cleanupFixture.
import { createHash, randomBytes } from "node:crypto";
import type { Client } from "pg";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { adminClient, connectDb, envValue } from "../demo/env";

export const PREFIX = "e2e-attack";
const EMAIL_DOMAIN = "dev.vaibo.test";
const PASSWORD_BYTES = 18;
const FUTURE_QUEST_BASE = "2090-01-01";
const FUTURE_QUEST_SPREAD_DAYS = 3000;
// Pagājis uzdevums ar zināmu atbildi: no pārlūka drīkst izpildīt tikai šodienas uzdevumu (v9, sērijas uzlīmes).
const PAST_QUEST_BASE = "1990-01-01";
const SESSION = { auth: { persistSession: false, autoRefreshToken: false } } as const;

export type ClubFixture = {
  id: string;
  chatId: string;
  forumId: string;
  messageId: string;
  postId: string;
};

export type Fixture = {
  db: Client;
  admin: SupabaseClient;
  attacker: SupabaseClient;
  anon: SupabaseClient;
  suffix: string;
  attackerId: string;
  victimId: string;
  mainClubId: string;
  // deletedMessageId: dzēsta ziņa privātajā grupā. Ne-biedrs nedrīkst uzzināt, ka tā ir dzēsta (v11 kļūdu secība).
  privateClub: ClubFixture & { commentId: string; eventId: string; deletedMessageId: string };
  ownClub: ClubFixture;
  // Uzbrucēja paša emoji reakcija savā grupā: emoji maiņas mēģinājumam.
  ownEmojiReactionId: string;
  existingPrivateChannels: string[];
  stickerId: string;
  otherStickerId: string;
  shipId: string;
  todayQuestId: string | null;
  futureQuest: { id: string; answer: string };
  pastQuest: { id: string; answer: string };
  prize: { id: string; stock: number } | null;
  raffleId: string;
};

// Daļēji izveidotie ID, lai cleanup strādā arī pēc kļūdas setup vidū.
export type Created = { db: Client | null; admin: SupabaseClient | null; userIds: string[]; prize: Fixture["prize"] };

function anonClient(): SupabaseClient {
  return createClient(envValue("NEXT_PUBLIC_SUPABASE_URL"), envValue("NEXT_PUBLIC_SUPABASE_ANON_KEY"), SESSION);
}

export async function one<T>(db: Client, sql: string, params: readonly unknown[] = []): Promise<T> {
  const res = await db.query(sql, [...params]);
  if (res.rows.length === 0) throw new Error(`Nav rindas: ${sql.slice(0, 60)}`);
  return res.rows[0] as T;
}

export async function createUser(admin: SupabaseClient, created: Created, role: string, suffix: string) {
  const email = `e2e-attack-${role}-${suffix}@${EMAIL_DOMAIN}`;
  const password = randomBytes(PASSWORD_BYTES).toString("base64url");
  const { data, error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error || !data.user) throw new Error(`Neizdevās izveidot lietotāju ${role}: ${error?.message ?? "?"}`);
  created.userIds.push(data.user.id);
  return { id: data.user.id, email, password };
}

async function createClub(db: Client, slug: string, owner: string, author: string): Promise<ClubFixture> {
  const { id } = await one<{ id: string }>(
    db,
    "insert into clubs (slug, name, created_by, visibility) values ($1, $1, $2, 'private') returning id",
    [slug, owner],
  );
  const chat = await one<{ id: string }>(db, "select id from channels where club_id = $1 and kind = 'chat' limit 1", [id]);
  const forum = await one<{ id: string }>(db, "select id from channels where club_id = $1 and kind = 'forum' limit 1", [id]);
  const message = await one<{ id: string }>(
    db,
    "insert into messages (channel_id, author_id, body) values ($1, $2, $3) returning id",
    [chat.id, author, `${PREFIX} message`],
  );
  const post = await one<{ id: string }>(
    db,
    "insert into posts (club_id, author_id, title, body, tags) values ($1, $2, $3, 'e2e-attack post body', '{pārējais}') returning id",
    [id, author, `${PREFIX} post`],
  );
  return { id, chatId: chat.id, forumId: forum.id, messageId: message.id, postId: post.id };
}

async function seedPrivateClub(db: Client, victimId: string, suffix: string, stickerId: string) {
  const base = await createClub(db, `${PREFIX}-${suffix}`, victimId, victimId);
  const comment = await one<{ id: string }>(
    db,
    "insert into comments (post_id, author_id, body) values ($1, $2, 'x') returning id",
    [base.postId, victimId],
  );
  await db.query("insert into message_reactions (message_id, user_id, sticker_id) values ($1, $2, $3)", [
    base.messageId,
    victimId,
    stickerId,
  ]);
  // Emoji reakcijas uz visiem 3 mērķiem, lai lasīšanas mēģinājumiem ir ko atrast.
  await db.query(
    `insert into emoji_reactions (message_id, post_id, comment_id, user_id, emoji)
     values ($1, null, null, $4, '🔥'), (null, $2, null, $4, '👀'), (null, null, $3, $4, '💯')`,
    [base.messageId, base.postId, comment.id, victimId],
  );
  // Ievietošanas trigeris (v2) notīra deleted_at, tāpēc ziņu dzēš ar atsevišķu update.
  const deleted = await one<{ id: string }>(
    db,
    "insert into messages (channel_id, author_id, body) values ($1, $2, $3) returning id",
    [base.chatId, victimId, `${PREFIX} deleted`],
  );
  await one(db, "update messages set deleted_at = now() where id = $1 returning id", [deleted.id]);
  await db.query("insert into votes (post_id, user_id, value) values ($1, $2, 1)", [base.postId, victimId]);
  const event = await one<{ id: string }>(
    db,
    `insert into events (club_id, title, starts_at, seats, opens_at)
     values ($1, $2, now() + interval '30 days', 10, now() - interval '1 day') returning id`,
    [base.id, `${PREFIX} event`],
  );
  await db.query("insert into registrations (event_id, user_id, status) values ($1, $2, 'confirmed')", [event.id, victimId]);
  return { ...base, commentId: comment.id, eventId: event.id, deletedMessageId: deleted.id };
}

async function seedVictimPrivateRows(db: Client, victimId: string, attackerId: string, suffix: string) {
  await db.query("select award_xp($1, 'admin', 10)", [victimId]);
  await db.query("select record_payment($1, $2, 100, $3, $4, now() + interval '30 days')", [
    victimId,
    `${PREFIX}-pay-${suffix}`,
    `cus_${PREFIX}`,
    `sub_${PREFIX}-${suffix}`,
  ]);
  await db.query("insert into reports (reporter_id, target_type, target_id, reason) values ($1, 'profile', $2, $3)", [
    victimId,
    attackerId,
    PREFIX,
  ]);
  await db.query("insert into audit_log (actor_id, action) values ($1, $2)", [victimId, `${PREFIX}-${suffix}`]);
  await db.query("insert into gift_codes (months, buyer_id, stripe_payment_id) values (1, $1, $2)", [
    victimId,
    `${PREFIX}-gift-${suffix}`,
  ]);
  const ship = await one<{ id: string }>(
    db,
    "insert into ships (user_id, title, repo_url, status) values ($1, $2, 'https://github.com/e2e/attack', 'pending') returning id",
    [victimId, PREFIX],
  );
  return ship.id;
}

async function seedQuestsAndPrize(db: Client, victimId: string, suffix: string) {
  const today = await db.query("select id from daily_quests where quest_date = vaibo_today()");
  const todayQuestId = (today.rows[0]?.id as string | undefined) ?? null;
  if (todayQuestId) {
    await db.query("insert into quest_completions (quest_id, user_id) values ($1, $2)", [todayQuestId, victimId]);
  }
  const answer = `${PREFIX}-answer-${suffix}`;
  const hash = createHash("sha256").update(answer).digest("hex");
  const future = await one<{ id: string }>(
    db,
    `insert into daily_quests (quest_date, title, tip, answer_hash, xp)
     values ($1::date + (random() * $2)::int, $3, 'x', $4, 5) returning id`,
    [FUTURE_QUEST_BASE, FUTURE_QUEST_SPREAD_DAYS, PREFIX, hash],
  );
  const past = await one<{ id: string }>(
    db,
    `insert into daily_quests (quest_date, title, tip, answer_hash, xp)
     values ($1::date + (random() * $2)::int, $3, 'x', $4, 5) returning id`,
    [PAST_QUEST_BASE, FUTURE_QUEST_SPREAD_DAYS, PREFIX, hash],
  );
  const prizeRes = await db.query("select id, stock from prizes where active and stock > 0 order by xp_cost desc limit 1");
  const prizeRow = prizeRes.rows[0] as { id: string; stock: number } | undefined;
  if (prizeRow) {
    await db.query("insert into prize_orders (prize_id, user_id, xp_spent, status) values ($1, $2, 1, 'cancelled')", [
      prizeRow.id,
      victimId,
    ]);
  }
  // Pagaidu izloze, lai draw_raffle un grant_tickets mēģinājumi neskar īsto izlozi.
  const raffle = await one<{ id: string }>(
    db,
    "insert into raffles (title, prize, draw_at) values ($1, 'x', now() + interval '1 year') returning id",
    [`${PREFIX}-${suffix}`],
  );
  await db.query("insert into raffle_entries (raffle_id, user_id, tickets) values ($1, $2, 1)", [raffle.id, victimId]);
  return { todayQuestId, futureQuest: { id: future.id, answer }, pastQuest: { id: past.id, answer }, prize: prizeRow ?? null, raffleId: raffle.id };
}

export async function createFixture(created: Created): Promise<Fixture> {
  const suffix = randomBytes(4).toString("hex");
  const db = await connectDb();
  created.db = db;
  const admin = adminClient();
  created.admin = admin;
  await cleanupLeftovers(db);

  const attackerUser = await createUser(admin, created, "a", suffix);
  const victim = await createUser(admin, created, "b", suffix);

  const sticker = await one<{ id: string }>(db, "select id from stickers where slug = 'zibens'");
  const otherSticker = await one<{ id: string }>(db, "select id from stickers where slug = 'rakete'");
  await db.query("select grant_sticker($1, 'zibens', 'admin'), grant_sticker($2, 'zibens', 'admin')", [
    victim.id,
    attackerUser.id,
  ]);
  const main = await one<{ id: string }>(db, "select id from clubs where is_main");
  const privateClub = await seedPrivateClub(db, victim.id, suffix, sticker.id);
  const ownClub = await createClub(db, `${PREFIX}-own-${suffix}`, attackerUser.id, attackerUser.id);
  const ownEmoji = await one<{ id: string }>(
    db,
    "insert into emoji_reactions (message_id, user_id, emoji) values ($1, $2, '👍') returning id",
    [ownClub.messageId, attackerUser.id],
  );
  const existing = await db.query(
    "select ch.id from channels ch join clubs c on c.id = ch.club_id where c.visibility = 'private' and c.slug not like $1",
    [`${PREFIX}-%`],
  );
  const shipId = await seedVictimPrivateRows(db, victim.id, attackerUser.id, suffix);
  const quests = await seedQuestsAndPrize(db, victim.id, suffix);
  created.prize = quests.prize;

  const attacker = createClient(envValue("NEXT_PUBLIC_SUPABASE_URL"), envValue("NEXT_PUBLIC_SUPABASE_ANON_KEY"), SESSION);
  const { error } = await attacker.auth.signInWithPassword({ email: attackerUser.email, password: attackerUser.password });
  if (error) throw new Error(`Uzbrucējs neienāca: ${error.message}`);

  return {
    db,
    admin,
    attacker,
    anon: anonClient(),
    suffix,
    attackerId: attackerUser.id,
    victimId: victim.id,
    mainClubId: main.id,
    privateClub,
    ownClub,
    ownEmojiReactionId: ownEmoji.id,
    existingPrivateChannels: existing.rows.map((r) => r.id as string),
    stickerId: sticker.id,
    otherStickerId: otherSticker.id,
    shipId,
    ...quests,
  };
}

// Atliekas no iepriekšējām palaišanām (ja process tika nogalināts pirms finally).
async function cleanupLeftovers(db: Client): Promise<void> {
  const like = `${PREFIX}-%`;
  await db.query("delete from daily_quests where title = $1 or title like $2", [PREFIX, like]);
  await db.query("delete from backup_runs where note = $1", [PREFIX]);
  await db.query("delete from audit_log where action like $1", [like]);
  await db.query("delete from gift_codes where stripe_payment_id like $1", [like]);
  await db.query("delete from raffles where title like $1", [like]);
  await db.query("delete from clubs where slug like $1", [like]);
  await deletePayments(db, [], like);
}

// payments ir tikai papildināma (trigeris payments_append_only). Testa rindas dzēš ar izslēgtiem trigeriem.
async function deletePayments(db: Client, userIds: readonly string[], like: string): Promise<void> {
  await db.query("begin");
  try {
    await db.query("set local session_replication_role = replica");
    await db.query("delete from payments where user_id = any($1::uuid[]) or stripe_id like $2", [[...userIds], like]);
    await db.query("commit");
  } catch (err) {
    await db.query("rollback");
    throw err;
  }
}

export async function cleanupFixture(created: Created): Promise<string[]> {
  const errors: string[] = [];
  const { db } = created;
  if (!db) return errors;
  const step = async (name: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (err) {
      errors.push(`${name}: ${err instanceof Error ? err.message : String(err)}`);
    }
  };
  const like = `${PREFIX}-%`;
  await step("leftovers", () => cleanupLeftovers(db));
  await step("payments", () => deletePayments(db, created.userIds, like));
  const prize = created.prize;
  if (prize) {
    await step("prize stock", () =>
      db.query("update prizes set stock = $2 where id = $1 and stock < $2", [prize.id, prize.stock]),
    );
  }
  await step("users", () => db.query("delete from auth.users where id = any($1::uuid[])", [created.userIds]));
  await step("db end", () => db.end());
  return errors;
}

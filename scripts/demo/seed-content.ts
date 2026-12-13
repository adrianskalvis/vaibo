// Foruma tēmas, atbildes, balsis, čata vēsture un ziņojumi.
import { TOPICS_1, type DemoTopic } from "./data-forum-1";
import { TOPICS_2 } from "./data-forum-2";
import { DEMO_CHAT, type ChatLine } from "./data-chat";
import { type Ctx, club, ensureMember, grantSticker, stickerIds, userId } from "./context";
import { DAY_MS, chance, clampPast, daytime, int, minutesLater, pastTime, shuffle } from "./rand";

const MAX_VOTERS = 12;
const DOWNVOTE_CHANCE = 0.08;
const CHAT_SPAN_DAYS = 7;

export const ALL_TOPICS: readonly DemoTopic[] = [...TOPICS_1, ...TOPICS_2];

type Counts = { posts: number; comments: number; votes: number };

async function insertTopic(ctx: Ctx, t: DemoTopic, counts: Counts): Promise<void> {
  const info = club(ctx, t.club);
  const main = club(ctx, "vaibo");
  await ensureMember(ctx, t.club, t.author);
  const postedAt = pastTime(ctx.now, t.daysAgo, t.daysAgo === 0 ? 8 : 14);
  // v28: visas tēmas galvenajā forumā, grupu norāda grupas birka.
  const post = await ctx.db.query<{ id: string }>(
    `insert into posts (club_id, author_id, title, body, tags, is_demo, created_at)
     values ($1, $2, $3, $4, $5::text[], true, $6) returning id`,
    [main.id, userId(ctx, t.author), t.title, t.body, t.tags, postedAt],
  );
  const postId = post.rows[0].id;
  counts.posts += 1;
  if (info.tagId) {
    await ctx.db.query("insert into post_club_tags (post_id, tag_id) values ($1, $2)", [postId, info.tagId]);
  }

  const answerIds: string[] = [];
  let at = postedAt;
  for (const ans of t.answers) {
    await ensureMember(ctx, t.club, ans.a);
    at = clampPast(ctx.now, daytime(minutesLater(at, int(6, 240))));
    const parent = ans.re === undefined ? null : answerIds[ans.re];
    const res = await ctx.db.query<{ id: string }>(
      `insert into comments (post_id, parent_id, author_id, body, is_demo, created_at)
       values ($1, $2, $3, $4, true, $5) returning id`,
      [postId, parent, userId(ctx, ans.a), ans.t, at],
    );
    answerIds.push(res.rows[0].id);
    counts.comments += 1;
  }

  const voters = shuffle([...info.members].filter((h) => h !== t.author)).slice(0, int(0, MAX_VOTERS));
  if (voters.length === 0) return;
  const values = voters.map((_, i) => `($1, $${i * 2 + 2}::uuid, $${i * 2 + 3}::smallint)`).join(", ");
  const params = voters.flatMap((h) => [userId(ctx, h), chance(DOWNVOTE_CHANCE) ? -1 : 1]);
  await ctx.db.query(`insert into votes (post_id, user_id, value) values ${values}`, [postId, ...params]);
  counts.votes += voters.length;
}

export async function seedForum(ctx: Ctx): Promise<Counts> {
  const counts: Counts = { posts: 0, comments: 0, votes: 0 };
  for (const topic of ALL_TOPICS) {
    await insertTopic(ctx, topic, counts);
  }
  return counts;
}

// Ziņu laiki: augošā secībā pēdējo 7 dienu dienas laikā.
function chatTimes(now: number, count: number): Date[] {
  const start = now - CHAT_SPAN_DAYS * DAY_MS;
  const raw = Array.from({ length: count }, () => daytime(new Date(start + int(0, CHAT_SPAN_DAYS * 24 * 60) * 60_000 + int(0, 59) * 1000)));
  return raw.map((d) => clampPast(now, d)).sort((a, b) => a.getTime() - b.getTime());
}

async function ownSticker(ctx: Ctx, handle: string, slug: string): Promise<void> {
  await grantSticker(ctx, handle, slug, "demo");
}

async function insertChat(ctx: Ctx, slug: string, lines: readonly ChatLine[], stickers: Map<string, string>): Promise<number> {
  const info = club(ctx, slug);
  const times = chatTimes(ctx.now, lines.length);
  const ids: string[] = [];
  for (const [i, line] of lines.entries()) {
    await ensureMember(ctx, slug, line.a);
    if (line.s) await ownSticker(ctx, line.a, line.s);
    const replyTo = line.re === undefined ? null : ids[line.re];
    const res = await ctx.db.query<{ id: string }>(
      `insert into messages (channel_id, author_id, body, sticker_id, reply_to, is_demo)
       values ($1, $2, $3, $4, $5, true) returning id`,
      [info.chatId, userId(ctx, line.a), line.t ?? null, line.s ? stickers.get(line.s) : null, replyTo],
    );
    ids.push(res.rows[0].id);
    for (const [who, sticker] of line.r ?? []) {
      await ensureMember(ctx, slug, who);
      await ownSticker(ctx, who, sticker);
      await ctx.db.query(
        "insert into message_reactions (message_id, user_id, sticker_id, created_at) values ($1, $2, $3, $4)",
        [res.rows[0].id, userId(ctx, who), stickers.get(sticker), clampPast(ctx.now, minutesLater(times[i], int(1, 90)))],
      );
    }
  }
  // check_message_insert liek created_at = now(). Vēsturei laikus pārraksta,
  // uz brīdi izslēdzot tikai labošanas sargu (tā pati transakcija).
  await ctx.db.query(
    `update messages m set created_at = v.at
     from unnest($1::uuid[], $2::timestamptz[]) as v(id, at) where m.id = v.id`,
    [ids, times],
  );
  return ids.length;
}

export async function seedChat(ctx: Ctx): Promise<Record<string, number>> {
  const stickers = await stickerIds(ctx.db);
  const counts: Record<string, number> = {};
  await ctx.db.query("alter table messages disable trigger messages_guard_update");
  for (const [slug, lines] of Object.entries(DEMO_CHAT)) {
    counts[slug] = await insertChat(ctx, slug, lines, stickers);
  }
  await ctx.db.query("alter table messages enable trigger messages_guard_update");
  return counts;
}

type DemoReport = { type: "post" | "comment" | "message"; match: string; reporter: string; reason: string };

const DEMO_REPORTS: readonly DemoReport[] = [
  { type: "post", match: "Python uz telefona", reporter: "stack_toms", reason: "Dublikāts. Tāds pats jautājums jau ir forumā." },
  { type: "comment", match: "Uzvarētājs mūsu kursā ir skolotājs.", reporter: "botu_baiba", reason: "Raksta par skolotāju bez viņa ziņas. Lūdzu pārbaudiet." },
  { type: "message", match: "rebase ir tad, kad gribi", reporter: "git_gatis", reason: "Maldina iesācējus par rebase." },
];

const REPORT_TARGET_SQL: Record<DemoReport["type"], string> = {
  post: "select id from posts where is_demo and title = $1 limit 1",
  comment: "select id from comments where is_demo and body = $1 limit 1",
  message: "select id from messages where is_demo and body like $1 || '%' limit 1",
};

export async function seedReports(ctx: Ctx): Promise<number> {
  for (const [i, r] of DEMO_REPORTS.entries()) {
    const target = await ctx.db.query<{ id: string }>(REPORT_TARGET_SQL[r.type], [r.match]);
    if (!target.rows[0]) throw new Error(`Ziņojumam nav mērķa: ${r.match}`);
    await ctx.db.query(
      "insert into reports (reporter_id, target_type, target_id, reason, created_at) values ($1, $2, $3, $4, $5)",
      [userId(ctx, r.reporter), r.type, target.rows[0].id, r.reason, pastTime(ctx.now, i, 6)],
    );
  }
  return DEMO_REPORTS.length;
}

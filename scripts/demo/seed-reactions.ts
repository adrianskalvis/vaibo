// Demo emoji reakcijas uz čata ziņām, foruma tēmām un daļu atbilžu (is_demo = true).
// Reaģē tikai tās grupas demo biedri, autors uz savu ierakstu nereaģē.
// Strādā tikai ar datubāzi, tāpēc to var palaist arī atsevišķi pēc esošas demo sēšanas.
import type { Client } from "pg";
import { chance, clampPast, int, minutesLater, pick, shuffle } from "./rand";

export const DEMO_EMOJI = [
  "👍", "❤️", "😂", "🔥", "🎉", "👀", "🤯", "💯", "🙏", "😅", "🚀", "🤔", "👏", "✅", "😭", "🐛", "☕", "💀",
] as const;

const MAX_MESSAGE_REACTIONS = 4;
const MAX_FORUM_REACTIONS = 5;
const COMMENT_REACTION_CHANCE = 0.45;
// Uz vienu ierakstu cilvēki parasti liek 1 līdz 3 dažādus emoji, nevis katrs savu.
const MAX_PALETTE = 3;
const MAX_DELAY_MINUTES = 180;

type Kind = "message" | "post" | "comment";
type Target = { id: string; club_id: string; author_id: string; created_at: Date };
type Row = { target: string; user: string; emoji: string; at: Date };
export type EmojiCounts = Record<Kind, number>;

const TARGET_SQL: Record<Kind, string> = {
  message: `select m.id, ch.club_id, m.author_id, m.created_at
            from messages m join channels ch on ch.id = m.channel_id
            where m.is_demo and m.deleted_at is null order by m.created_at, m.body`,
  post: `select id, club_id, author_id, created_at from posts where is_demo order by created_at, title`,
  comment: `select cm.id, p.club_id, cm.author_id, cm.created_at
            from comments cm join posts p on p.id = cm.post_id
            where cm.is_demo order by cm.created_at, cm.body`,
};

const COLUMN: Record<Kind, string> = { message: "message_id", post: "post_id", comment: "comment_id" };

async function demoMembers(db: Client): Promise<Map<string, string[]>> {
  const res = await db.query<{ club_id: string; user_id: string }>(
    `select cm.club_id, cm.user_id from club_members cm join profiles p on p.id = cm.user_id
     where p.is_demo order by cm.club_id, p.username`,
  );
  const byClub = new Map<string, string[]>();
  for (const r of res.rows) {
    byClub.set(r.club_id, [...(byClub.get(r.club_id) ?? []), r.user_id]);
  }
  return byClub;
}

function reactionCount(kind: Kind): number {
  if (kind === "message") return int(0, MAX_MESSAGE_REACTIONS);
  if (kind === "post") return int(0, MAX_FORUM_REACTIONS);
  return chance(COMMENT_REACTION_CHANCE) ? int(1, MAX_FORUM_REACTIONS) : 0;
}

// Katrs lietotājs vienam ierakstam liek vienu emoji, tāpēc unikālais indekss (mērķis, lietotājs, emoji) netiek pārkāpts.
function planRows(kind: Kind, targets: readonly Target[], members: Map<string, string[]>, now: number): Row[] {
  return targets.flatMap((t) => {
    const count = reactionCount(kind);
    if (count === 0) return [];
    const palette = shuffle(DEMO_EMOJI).slice(0, int(1, MAX_PALETTE));
    const users = shuffle((members.get(t.club_id) ?? []).filter((u) => u !== t.author_id)).slice(0, count);
    return users.map((user) => ({
      target: t.id,
      user,
      emoji: pick(palette),
      at: clampPast(now, minutesLater(t.created_at, int(1, MAX_DELAY_MINUTES))),
    }));
  });
}

async function insertRows(db: Client, kind: Kind, rows: readonly Row[]): Promise<void> {
  if (rows.length === 0) return;
  const targets = rows.map((r) => r.target);
  const users = rows.map((r) => r.user);
  const emoji = rows.map((r) => r.emoji);
  await db.query(
    `insert into emoji_reactions (${COLUMN[kind]}, user_id, emoji, is_demo)
     select t, u, e, true from unnest($1::uuid[], $2::uuid[], $3::text[]) as v(t, u, e)`,
    [targets, users, emoji],
  );
  // created_at liek trigeris (now()). Vēsturei laiku pārraksta pēc ievietošanas (mērķis, lietotājs, emoji ir unikāli).
  await db.query(
    `update emoji_reactions er set created_at = v.at
     from unnest($1::uuid[], $2::uuid[], $3::text[], $4::timestamptz[]) as v(t, u, e, at)
     where er.${COLUMN[kind]} = v.t and er.user_id = v.u and er.emoji = v.e and er.is_demo`,
    [targets, users, emoji, rows.map((r) => r.at)],
  );
}

export async function seedEmojiReactions(db: Client, now: number): Promise<EmojiCounts> {
  const members = await demoMembers(db);
  const counts: EmojiCounts = { message: 0, post: 0, comment: 0 };
  for (const kind of ["message", "post", "comment"] as const) {
    const targets = await db.query<Target>(TARGET_SQL[kind]);
    const rows = planRows(kind, targets.rows, members, now);
    await insertRows(db, kind, rows);
    counts[kind] = rows.length;
  }
  return counts;
}

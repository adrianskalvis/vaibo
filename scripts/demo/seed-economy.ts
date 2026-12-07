// XP vēsture, dienas uzdevumi, projekti, balvas, izloze un rezerves kopija.
import { DEMO_USERS } from "./data-users";
import { DEMO_PRIZES, DEMO_RAFFLE_PRIZE, DEMO_SHIPS } from "./data-clubs";
import { DEMO_QUESTS } from "./data-quests";
import { DEMO_BACKUP_NOTE, DEMO_RAFFLE_TITLE } from "./env";
import { type Ctx, backdateLastXp, club, userId } from "./context";
import { DAY_MS, chance, clampPast, daytime, int, minutesLater, pick, shuffle } from "./rand";

const QUEST_DAYS_BACK = 7;
const PAST_XP_SOURCES = ["event", "post", "quest"] as const;
const SHIP_REVIEWER = "stack_toms";
const RAFFLE_DAYS_AHEAD = 10;
const RAFFLE_ENTRANTS = 25;
const BACKUP_SIZE_BYTES = 5_318_412;
const HASH_SQL = "encode(extensions.digest(lower(trim($1)), 'sha256'), 'hex')";

export async function seedPrizes(ctx: Ctx): Promise<number> {
  let added = 0;
  for (const p of DEMO_PRIZES) {
    const res = await ctx.db.query(
      `insert into prizes (title, description, xp_cost, stock, plus_only)
       select $1, $2, $3, $4, $5 where not exists (select 1 from prizes where title = $1)`,
      [p.title, p.description, p.xpCost, p.stock, p.plusOnly],
    );
    added += res.rowCount ?? 0;
  }
  return added;
}

// Uzdevumi no pirms 7 dienām līdz +60 dienām. Esošos datumus neaiztiek,
// izņemot tos, kam nav atbildes (seed.sql uzdevums): tie saņem jautājumu ar atbildi.
export async function seedQuests(ctx: Ctx): Promise<{ added: number; fixed: number }> {
  let added = 0;
  let fixed = 0;
  for (const [i, q] of DEMO_QUESTS.entries()) {
    const offset = i - QUEST_DAYS_BACK;
    const ins = await ctx.db.query(
      `insert into daily_quests (quest_date, title, tip, xp, answer_hash)
       values (vaibo_today() + $2::int, $3, $4, $5, ${HASH_SQL})
       on conflict (quest_date) do nothing`,
      [q.answer, offset, q.title, q.tip, q.xp],
    );
    added += ins.rowCount ?? 0;
    const upd = await ctx.db.query(
      `update daily_quests set title = $3, tip = $4, answer_hash = ${HASH_SQL}
       where quest_date = vaibo_today() + $2::int and answer_hash is null`,
      [q.answer, offset, q.title, q.tip],
    );
    fixed += upd.rowCount ?? 0;
  }
  return { added, fixed };
}

// XP, kas sakrāts pirms vairāk nekā 2 nedēļām. Nedēļas topā tas neparādās.
export async function seedPastXp(ctx: Ctx): Promise<void> {
  for (const u of DEMO_USERS) {
    const uid = userId(ctx, u.handle);
    let left = u.pastXp;
    while (left > 0) {
      const amount = Math.min(left, int(20, 160));
      left -= amount;
      await ctx.db.query("select award_xp($1, $2, $3)", [uid, pick(PAST_XP_SOURCES), amount]);
      await backdateLastXp(ctx, uid, daytime(new Date(ctx.now - int(15, 60) * DAY_MS)));
    }
  }
}

// Pēdējo 7 dienu uzdevumi caur complete_quest: XP, sērija un sērijas uzlīmes pēc noteikumiem.
export async function seedQuestHistory(ctx: Ctx): Promise<number> {
  const quests = await ctx.db.query<{ id: string; quest_date: string }>(
    `select id, quest_date::text from daily_quests
     where quest_date between vaibo_today() - $1::int and vaibo_today() order by quest_date`,
    [QUEST_DAYS_BACK],
  );
  const activity = new Map(DEMO_USERS.map((u) => [u.handle, chance(0.75) ? 0.35 + Math.min(u.pastXp, 900) / 1500 : 0]));
  let done = 0;
  for (const q of quests.rows) {
    const dayStart = Date.parse(`${q.quest_date}T06:00:00Z`);
    for (const [handle, p] of activity) {
      if (!chance(p)) continue;
      const uid = userId(ctx, handle);
      const at = clampPast(ctx.now, new Date(dayStart + int(0, 15 * 60) * 60_000));
      await ctx.db.query("select complete_quest($1, $2)", [q.id, uid]);
      await ctx.db.query("update quest_completions set completed_at = $3 where quest_id = $1 and user_id = $2", [q.id, uid, at]);
      await backdateLastXp(ctx, uid, at);
      done += 1;
    }
  }
  return done;
}

// Apstiprina ar review_ship, lai XP un uzlīme ship-it nāk pēc noteikumiem.
// Demo nav globālā administratora, tāpēc recenzents to ir tikai šīs transakcijas laikā.
export async function seedShips(ctx: Ctx): Promise<{ approved: number; pending: number }> {
  const reviewer = userId(ctx, SHIP_REVIEWER);
  await ctx.db.query("update profiles set is_global_admin = true where id = $1", [reviewer]);
  let approved = 0;
  for (const s of DEMO_SHIPS) {
    const uid = userId(ctx, s.author);
    const createdAt = clampPast(ctx.now, daytime(new Date(ctx.now - s.daysAgo * DAY_MS - int(30, 600) * 60_000)));
    const res = await ctx.db.query<{ id: string }>(
      `insert into ships (user_id, club_id, title, repo_url, demo_url, description, is_demo, created_at)
       values ($1, $2, $3, $4, $5, $6, true, $7) returning id`,
      [uid, s.club ? club(ctx, s.club).id : null, s.title,
        `https://github.com/${s.author.replace(/_/g, "-")}/${s.repo}`, s.demoUrl ?? null, s.description, createdAt],
    );
    if (!s.approved) continue;
    await ctx.db.query("select review_ship($1, $2, true)", [res.rows[0].id, reviewer]);
    await backdateLastXp(ctx, uid, clampPast(ctx.now, minutesLater(createdAt, int(60, 1200))));
    approved += 1;
  }
  await ctx.db.query("update profiles set is_global_admin = false where id = $1", [reviewer]);
  return { approved, pending: DEMO_SHIPS.length - approved };
}

export async function seedRaffle(ctx: Ctx): Promise<number> {
  const res = await ctx.db.query<{ id: string }>(
    `insert into raffles (title, prize, draw_at) values ($1, $2, now() + make_interval(days => $3)) returning id`,
    [DEMO_RAFFLE_TITLE, DEMO_RAFFLE_PRIZE, RAFFLE_DAYS_AHEAD],
  );
  const entrants = shuffle([...ctx.users.keys()]).slice(0, RAFFLE_ENTRANTS);
  for (const handle of entrants) {
    await ctx.db.query("select grant_tickets($1, $2, $3)", [res.rows[0].id, userId(ctx, handle), int(1, 4)]);
  }
  return entrants.length;
}

export async function seedBackup(ctx: Ctx): Promise<void> {
  await ctx.db.query(
    "insert into backup_runs (finished_at, ok, size_bytes, note) values (now() - interval '3 hours', true, $1, $2)",
    [BACKUP_SIZE_BYTES, DEMO_BACKUP_NOTE],
  );
}

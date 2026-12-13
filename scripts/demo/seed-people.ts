// Lietotāji, profili, sākuma uzlīmes, grupas, biedri, pasākumi un vāki.
import { randomBytes } from "node:crypto";
import type { Client } from "pg";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEMO_EMAIL_DOMAIN } from "./env";
import { COMMON_STICKERS, DEMO_USERS, PLUS_STICKERS } from "./data-users";
import { DEMO_CLUBS, DEMO_EVENTS } from "./data-clubs";
import { type ClubInfo, type Ctx, club, grantSticker, userId } from "./context";
import { DAY_MS, chance, float, int, minutesLater, shuffle } from "./rand";

const CREATE_BATCH = 8;
const MAX_EXTRA_STICKERS = 6;
const MAX_COVER_STICKERS = 6;

async function createOne(sb: SupabaseClient, handle: string): Promise<string> {
  const { data, error } = await sb.auth.admin.createUser({
    email: `${handle}@${DEMO_EMAIL_DOMAIN}`,
    password: randomBytes(18).toString("base64url"),
    email_confirm: true,
    user_metadata: { user_name: handle },
  });
  if (error || !data.user) {
    throw new Error(`Neizdevās izveidot ${handle}: ${error?.message ?? "nav lietotāja"}. Palaid ar --force.`);
  }
  return data.user.id;
}

export async function createUsers(sb: SupabaseClient, db: Client): Promise<Map<string, string>> {
  const users = new Map<string, string>();
  for (let i = 0; i < DEMO_USERS.length; i += CREATE_BATCH) {
    const batch = DEMO_USERS.slice(i, i + CREATE_BATCH);
    const ids = await Promise.all(batch.map((u) => createOne(sb, u.handle)));
    batch.forEach((u, j) => users.set(u.handle, ids[j]));
  }
  // handle_new_user veido profilu. Pārbauda, ka segvārds palika tāds pats.
  const res = await db.query<{ id: string; username: string }>(
    "select id, username from profiles where id = any($1::uuid[])",
    [[...users.values()]],
  );
  const byId = new Map(res.rows.map((r) => [r.id, r.username]));
  for (const [handle, id] of users) {
    if (byId.get(id) !== handle) throw new Error(`Profils ${handle} netika izveidots ar pareizo segvārdu`);
  }
  return users;
}

export async function setupProfiles(ctx: Ctx): Promise<void> {
  for (const u of DEMO_USERS) {
    const uid = userId(ctx, u.handle);
    const onboarded = new Date(ctx.now - int(16, 70) * DAY_MS - int(0, 600) * 60_000);
    const plusUntil = u.plus ? new Date(ctx.now + int(20, 90) * DAY_MS) : null;
    await ctx.db.query(
      `update profiles set is_demo = true, bio = $2, cover_bg = $3, plus_until = $4, created_at = $5
       where id = $1`,
      [uid, u.bio, u.cover, plusUntil, minutesLater(onboarded, -int(1, 30))],
    );
    // Tā pati funkcija, ko izsauc ienākšanas plūsma: intereses, onboarded_at, uzlīme zibens.
    await ctx.db.query("select finish_onboarding($1, $2::text[])", [uid, u.interests]);
    await ctx.db.query("update profiles set onboarded_at = $2 where id = $1", [uid, onboarded]);

    const pool: string[] = [...COMMON_STICKERS.filter((s) => s !== "zibens"), ...(u.plus ? PLUS_STICKERS : [])];
    for (const slug of shuffle(pool).slice(0, int(0, MAX_EXTRA_STICKERS))) {
      await grantSticker(ctx, u.handle, slug, "demo");
    }
  }
}

async function insertMembers(ctx: Ctx, clubId: string, handles: readonly string[], role: "admin" | "member"): Promise<void> {
  for (const handle of handles) {
    await ctx.db.query(
      `insert into club_members (club_id, user_id, role, joined_at) values ($1, $2, $3, $4)
       on conflict (club_id, user_id) do update set role = excluded.role`,
      [clubId, userId(ctx, handle), role, new Date(ctx.now - int(8, 60) * DAY_MS)],
    );
  }
}

// v28: grupai nav foruma kanāla, ir grupas birka (trigeris create_club_defaults). Galvenajai grupai birkas nav.
async function channelsOf(db: Client, clubId: string): Promise<{ chatId: string; tagId: string | null }> {
  const res = await db.query<{ id: string }>(
    "select id from channels where club_id = $1 and kind = 'chat' order by position, created_at limit 1",
    [clubId],
  );
  const chat = res.rows[0];
  if (!chat) throw new Error("Grupai nav čata kanāla");
  const tag = await db.query<{ id: string }>(
    "select id from club_tags where club_id = $1 order by created_at, slug limit 1",
    [clubId],
  );
  return { chatId: chat.id, tagId: tag.rows[0]?.id ?? null };
}

export async function setupClubs(ctx: Ctx): Promise<void> {
  const main = await ctx.db.query<{ id: string }>("select id from clubs where is_main");
  const mainId = main.rows[0]?.id;
  if (!mainId) throw new Error("Nav galvenās grupas (seed.sql)");
  ctx.clubs.set("vaibo", {
    id: mainId, visibility: "public", admins: [], members: new Set(ctx.users.keys()), ...(await channelsOf(ctx.db, mainId)),
  });

  for (const c of DEMO_CLUBS) {
    let clubId: string;
    if (c.isBase) {
      const res = await ctx.db.query<{ id: string }>(
        "update clubs set color = $2, interests = $3::text[], description = $4 where slug = $1 returning id",
        [c.slug, c.color, c.interests, c.description],
      );
      if (!res.rows[0]) throw new Error(`Nav bāzes grupas ${c.slug}`);
      clubId = res.rows[0].id;
    } else {
      const res = await ctx.db.query<{ id: string }>(
        `insert into clubs (slug, name, description, visibility, color, interests, is_demo, created_by, created_at)
         values ($1, $2, $3, $4, $5, $6::text[], true, $7, $8) returning id`,
        [c.slug, c.name, c.description, c.visibility, c.color, c.interests, userId(ctx, c.admins[0]),
          new Date(ctx.now - int(30, 90) * DAY_MS)],
      );
      clubId = res.rows[0].id;
    }
    await insertMembers(ctx, clubId, c.admins, "admin");
    await insertMembers(ctx, clubId, c.members, "member");
    const info: ClubInfo = {
      id: clubId, visibility: c.visibility, admins: c.admins,
      members: new Set([...c.admins, ...c.members]), ...(await channelsOf(ctx.db, clubId)),
    };
    ctx.clubs.set(c.slug, info);
  }
}

function registrantsFor(ctx: Ctx, slug: string, total: number, first: readonly string[], last: readonly string[]): string[] {
  const info = club(ctx, slug);
  const fixed = new Set([...first, ...last]);
  const members = shuffle([...info.members].filter((h) => !fixed.has(h)));
  const others = info.visibility === "public"
    ? shuffle([...ctx.users.keys()].filter((h) => !fixed.has(h) && !info.members.has(h)))
    : [];
  const middle = [...members, ...others].slice(0, total - first.length - last.length);
  const all = [...first, ...middle, ...last];
  if (all.length !== total) throw new Error(`Pasākumam grupā ${slug} nepietiek cilvēku`);
  return all;
}

export async function setupEvents(ctx: Ctx): Promise<void> {
  for (const e of DEMO_EVENTS) {
    const info = club(ctx, e.club);
    const opensAt = new Date(ctx.now - int(3, 9) * DAY_MS);
    const res = await ctx.db.query<{ id: string }>(
      `insert into events (club_id, title, description, location, starts_at, seats, opens_at, created_by, is_demo, created_at)
       values ($1, $2, $3, $4,
               (date_trunc('day', now() at time zone 'Europe/Riga') + make_interval(days => $5, hours => $6)) at time zone 'Europe/Riga',
               $7, $8, $9, true, $10)
       returning id`,
      [info.id, e.title, e.description, e.location, e.daysAhead, e.hour, e.seats, opensAt,
        userId(ctx, info.admins[0]), minutesLater(opensAt, -int(60, 2000))],
    );
    const eventId = res.rows[0].id;
    const people = registrantsFor(ctx, e.club, e.registrations, e.first ?? [], e.last ?? []);
    const ids: string[] = [];
    const times: Date[] = [];
    let offsetMinutes = 0;
    for (const handle of people) {
      await ctx.db.query("select register_for_event($1, $2)", [eventId, userId(ctx, handle)]);
      offsetMinutes += int(4, 80);
      ids.push(userId(ctx, handle));
      times.push(minutesLater(opensAt, offsetMinutes));
    }
    // register_for_event liek now(). Secība rindā paliek tāda pati, laiki izklīst.
    await ctx.db.query(
      `update registrations r set created_at = least(v.at, now() - interval '5 minutes')
       from unnest($2::uuid[], $3::timestamptz[]) as v(user_id, at)
       where r.event_id = $1 and r.user_id = v.user_id`,
      [eventId, ids, times],
    );
  }
}

// Bāzes pasākumam ar tieši 2 brīvām vietām piesakās viens demo lietotājs,
// lai "palikušas 2 vietas" ir tikai vienam pasākumam.
export async function nudgeBaseEvents(ctx: Ctx): Promise<number> {
  const res = await ctx.db.query<{ id: string }>(
    `select id from public_events
     where free = 2 and starts_at > now() and opens_at <= now()
       and id in (select id from events where not is_demo)`,
  );
  for (const row of res.rows) {
    await ctx.db.query("select register_for_event($1, $2)", [row.id, userId(ctx, "bugu_mednieks")]);
  }
  return res.rowCount ?? 0;
}

export async function placeCoverStickers(ctx: Ctx): Promise<number> {
  let placed = 0;
  for (const handle of ctx.users.keys()) {
    const uid = userId(ctx, handle);
    const owned = await ctx.db.query<{ sticker_id: string }>("select sticker_id from user_stickers where user_id = $1", [uid]);
    const chosen = shuffle(owned.rows.map((r) => r.sticker_id)).slice(0, int(1, MAX_COVER_STICKERS));
    for (const [z, stickerId] of chosen.entries()) {
      await ctx.db.query(
        `insert into profile_stickers (user_id, sticker_id, x, y, rotation, scale, z)
         values ($1, $2, $3, $4, $5, $6, $7)`,
        [uid, stickerId, float(8, 88), float(10, 85), chance(0.2) ? 0 : float(-28, 28), float(0.75, 1.45), z],
      );
      placed += 1;
    }
  }
  return placed;
}

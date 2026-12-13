// Kopīgais stāvoklis demo sēšanas laikā un mazi palīgi.
import type { Client } from "pg";

export type ClubInfo = {
  id: string;
  chatId: string;
  // v28: forums ir tikai galvenajā grupā. Grupas tēma iet tur ar šo birku (galvenajai grupai null).
  tagId: string | null;
  visibility: "public" | "private";
  admins: readonly string[];
  members: Set<string>;
};

export type Ctx = {
  db: Client;
  now: number;
  users: ReadonlyMap<string, string>;
  plus: ReadonlySet<string>;
  clubs: Map<string, ClubInfo>;
};

export function userId(ctx: Ctx, handle: string): string {
  const id = ctx.users.get(handle);
  if (!id) throw new Error(`Nezināms demo lietotājs: ${handle}`);
  return id;
}

export function club(ctx: Ctx, slug: string): ClubInfo {
  const info = ctx.clubs.get(slug);
  if (!info) throw new Error(`Nezināma grupa: ${slug}`);
  return info;
}

// Publiskā grupā lietotājs vienkārši pievienojas. Privātā grupā tas ir datu kļūda.
export async function ensureMember(ctx: Ctx, slug: string, handle: string): Promise<void> {
  const info = club(ctx, slug);
  if (info.members.has(handle)) return;
  if (info.visibility === "private") {
    throw new Error(`${handle} nav privātās grupas ${slug} biedrs`);
  }
  await ctx.db.query(
    "insert into club_members (club_id, user_id, joined_at) values ($1, $2, $3) on conflict do nothing",
    [info.id, userId(ctx, handle), new Date(ctx.now - 20 * 24 * 3600 * 1000)],
  );
  info.members.add(handle);
}

export async function grantSticker(ctx: Ctx, handle: string, slug: string, source: string): Promise<void> {
  await ctx.db.query("select grant_sticker($1, $2, $3)", [userId(ctx, handle), slug, source]);
}

export async function stickerIds(db: Client): Promise<Map<string, string>> {
  const res = await db.query<{ slug: string; id: string }>("select slug, id from stickers");
  return new Map(res.rows.map((r) => [r.slug, r.id]));
}

// Pēdējais xp_events ieraksts lietotājam saņem norādīto laiku (funkcijas liek now()).
export async function backdateLastXp(ctx: Ctx, uid: string, at: Date): Promise<void> {
  await ctx.db.query(
    "update xp_events set created_at = $2 where id = (select max(id) from xp_events where user_id = $1)",
    [uid, at],
  );
}

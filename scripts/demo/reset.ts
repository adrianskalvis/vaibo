// Demo datu dzēšana: delete_demo_data(), demo izloze, demo rezerves kopija, demo auth lietotāji.
// Dienas uzdevumi un balvas paliek, tās nav demo dati.
import type { Client } from "pg";
import type { SupabaseClient } from "@supabase/supabase-js";
import { DEMO_BACKUP_NOTE, DEMO_EMAIL_DOMAIN, DEMO_RAFFLE_TITLE } from "./env";

export type ResetCounts = Record<string, number>;

async function demoUserIds(db: Client): Promise<string[]> {
  const res = await db.query<{ id: string }>(
    `select id from profiles where is_demo
     union
     select id from auth.users where email like '%@' || $1`,
    [DEMO_EMAIL_DOMAIN],
  );
  return res.rows.map((r) => r.id);
}

export async function resetDemo(db: Client, sb: SupabaseClient): Promise<ResetCounts> {
  const ids = await demoUserIds(db);

  await db.query("begin");
  let counts: ResetCounts;
  try {
    const raffles = await db.query("delete from raffles where title = $1", [DEMO_RAFFLE_TITLE]);
    const backups = await db.query("delete from backup_runs where note = $1", [DEMO_BACKUP_NOTE]);
    const res = await db.query<{ result: ResetCounts }>("select delete_demo_data() as result");
    counts = { ...res.rows[0].result, raffles: raffles.rowCount ?? 0, backup_runs: backups.rowCount ?? 0 };
    await db.query("commit");
  } catch (err) {
    await db.query("rollback");
    throw err;
  }

  let deleted = 0;
  for (const id of ids) {
    const { error } = await sb.auth.admin.deleteUser(id);
    if (error && !/not.?found/i.test(error.message)) {
      throw new Error(`Neizdevās izdzēst auth lietotāju ${id}: ${error.message}`);
    }
    if (!error) deleted += 1;
  }
  return { ...counts, auth_users: deleted };
}

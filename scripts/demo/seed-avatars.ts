// Demo profila bildes (BACKLOG punkts 6): katram otrajam demo lietotājam bez avatāra uzliek vienu no viņa paša uzlīmēm,
// tāpat kā to izdarītu lietotājs logā "Profila bilde". Pārējie paliek ar burtu, lai redzami abi varianti.
// Augšupielādētu foto demo nav: izdomātu cilvēku sejas nepublicē.
// Atsevišķi: `npm run demo:avatars`.
import type { Client } from "pg";

export async function seedAvatars(db: Client): Promise<number> {
  // Atkārtota palaišana: iepriekšējie demo uzlīmju avatāri tiek noņemti un izvēlēti no jauna.
  await db.query("update profiles set avatar_url = null where is_demo and avatar_url like '/stickers/%'");
  const res = await db.query<{ id: string; sticker_id: string }>(
    `select p.id, first.sticker_id
       from (select id, row_number() over (order by username) as n from profiles where is_demo and avatar_url is null) p
       cross join lateral (
         -- Zibens ir visiem (pirmā ienākšana), tāpēc to ņem tikai, ja citas nav. Pārējās jauc pēc ID, bet vienmēr vienādi.
         select us.sticker_id from user_stickers us join stickers s on s.id = us.sticker_id
          where us.user_id = p.id order by s.slug = 'zibens', md5(p.id::text || us.sticker_id::text) limit 1
       ) first
      where p.n % 2 = 0`,
  );
  for (const row of res.rows) {
    await db.query("select set_sticker_avatar($1, $2)", [row.id, row.sticker_id]);
  }
  return res.rows.length;
}

async function main(): Promise<void> {
  const { connectDb, describeError } = await import("./env");
  const db = await connectDb();
  try {
    console.log(`Demo uzlīmju avatāri: ${await seedAvatars(db)}`);
  } catch (err) {
    console.error(`Kļūda: ${describeError(err)}`);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}

if (require.main === module) void main();

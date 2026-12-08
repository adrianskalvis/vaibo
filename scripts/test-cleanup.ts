// `npm run test:cleanup`: izdzēš e2e un ekrānuzņēmumu testa lietotājus (un kaskādē viņu ziņas).
// Palaiž e2e testa beigās un pēc `npm run screens`, lai testa vārdi nerādās čatā un biedru sarakstā.
import { adminClient, connectDb, describeError } from "./demo/env";

const TEST_EMAILS = ["e2e-%@dev.vaibo.test", "ekrana-kapteinis@dev.vaibo.test"];

export async function cleanupTestUsers(): Promise<number> {
  const db = await connectDb();
  try {
    // Storage failus SQL dzēst nedrīkst (Supabase to aizliedz), tāpēc tos noņem caur Storage API pirms lietotājiem.
    const files = await db.query<{ path: string }>(
      "select a.path from attachments a join auth.users u on u.id = a.uploader_id where u.email like any($1::text[])",
      [TEST_EMAILS],
    );
    if (files.rows.length) {
      const { error } = await adminClient().storage.from("attachments").remove(files.rows.map((r) => r.path));
      if (error) console.error("test-cleanup storage", error.message);
    }
    // Profila bildes: spainī avatars katram lietotājam sava mape <user_id>/.
    const users = await db.query<{ id: string }>("select id from auth.users where email like any($1::text[])", [TEST_EMAILS]);
    for (const { id } of users.rows) {
      const { data: list } = await adminClient().storage.from("avatars").list(id);
      if (list?.length) {
        const { error } = await adminClient().storage.from("avatars").remove(list.map((f) => `${id}/${f.name}`));
        if (error) console.error("test-cleanup avatars", error.message);
      }
    }
    const res = await db.query("delete from auth.users where email like any($1::text[])", [TEST_EMAILS]);
    // Testa grupas paliek bez autora (created_by on delete set null), tāpēc tās dzēš atsevišķi.
    await db.query("delete from clubs where slug like 'e2e-grupa-%' and not is_main");
    return res.rowCount ?? 0;
  } finally {
    await db.end();
  }
}

if (require.main === module) {
  cleanupTestUsers()
    .then((n) => console.log(`testa lietotāji izdzēsti: ${n}`))
    .catch((err) => {
      console.error(describeError(err));
      process.exit(1);
    });
}

// `npm run test:cleanup`: izdzēš e2e un ekrānuzņēmumu testa lietotājus (un kaskādē viņu ziņas).
// Palaiž e2e testa beigās un pēc `npm run screens`, lai testa vārdi nerādās čatā un biedru sarakstā.
import { connectDb, describeError } from "./demo/env";

const TEST_EMAILS = ["e2e-%@dev.vaibo.test", "ekrana-kapteinis@dev.vaibo.test"];

export async function cleanupTestUsers(): Promise<number> {
  const db = await connectDb();
  try {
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

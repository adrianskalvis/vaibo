// `npm run test:cleanup`: izdzēš e2e un ekrānuzņēmumu testa lietotājus (un kaskādē viņu ziņas).
// Palaiž e2e testa beigās un pēc `npm run screens`, lai testa vārdi nerādās čatā un biedru sarakstā.
import type { Client } from "pg";
import { adminClient, connectDb, describeError, envValue } from "./demo/env";

const TEST_EMAILS = ["e2e-%@dev.vaibo.test", "ekrana-kapteinis@dev.vaibo.test"];
// Compilo SQL vietas spainī compilo-sql (v41): <user_id>/<vieta>.tar.gz.
const COMPILO_SQL_SLOTS = ["main", "db2", "db3"] as const;

// Testa pirkuma abonementu (e2e/stripe-pirkums.spec.ts) Stripe sandbox kontā atceļ uzreiz, lai tas nekrājas.
async function cancelTestSubscriptions(db: Client): Promise<void> {
  const subs = await db.query<{ stripe_subscription_id: string }>(
    "select s.stripe_subscription_id from subscriptions s join auth.users u on u.id = s.user_id where u.email like any($1::text[])",
    [TEST_EMAILS],
  );
  if (!subs.rows.length) return;
  const key = envValue("STRIPE_SECRET_KEY");
  if (!key.startsWith("sk_test_") && !key.startsWith("rk_test_")) return;
  for (const { stripe_subscription_id: id } of subs.rows) {
    const res = await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(id)}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${key}` },
    });
    if (!res.ok && res.status !== 404) console.error("test-cleanup stripe", res.status);
  }
}

// payments ir "on delete restrict" un trigeris protect_payments aizliedz dzēst (īstu lietotāju vēsture paliek).
// Testa lietotāju maksājumus dzēš vienā transakcijā ar izslēgtiem trigeriem, tikai šai tabulai.
async function deleteTestPayments(db: Client): Promise<void> {
  await db.query("begin");
  try {
    await db.query("set local session_replication_role = replica");
    await db.query("delete from payments p using auth.users u where u.id = p.user_id and u.email like any($1::text[])", [TEST_EMAILS]);
    await db.query("commit");
  } catch (err) {
    await db.query("rollback");
    throw err;
  }
}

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
    // Compilo SQL mākoņa kopijas: līdz 3 failiem <user_id>/{main,db2,db3}.tar.gz (migrācijas v38, v41).
    if (users.rows.length) {
      const paths = users.rows.flatMap(({ id }) => COMPILO_SQL_SLOTS.map((slot) => `${id}/${slot}.tar.gz`));
      const { error } = await adminClient().storage.from("compilo-sql").remove(paths);
      if (error) console.error("test-cleanup compilo-sql", error.message);
    }
    await cancelTestSubscriptions(db);
    await deleteTestPayments(db);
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

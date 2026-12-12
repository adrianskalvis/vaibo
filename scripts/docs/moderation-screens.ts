// Dokumentācijas attēli 54 līdz 57: tēmas dzēšana un ziņojuma noņemšana (docs/dokumentacijai/IZMAINAS.md 13. nodaļa).
// Palaišana: npm run dev (citā logā), tad npx tsx scripts/docs/moderation-screens.ts
// Uz brīdi padara testa lietotāju par globālo administratoru, beigās to atceļ un izdzēš lietotāju ar visu saturu.
import { chromium, type Page } from "@playwright/test";
import { connectDb } from "../demo/env";
import { cleanupTestUsers } from "../test-cleanup";

const BASE = process.env.SCREENS_BASE ?? "http://localhost:3000";
const OUT = "docs/dokumentacijai/atteli";
const USER = "ekrana-kapteinis";
const CLUB = "vtdt-web";
const SETTLE_MS = 800;
const TITLE = "Kā sākt ar CSS režģi?";

async function login(page: Page) {
  await page.goto(`${BASE}/dev-login`);
  await page.getByLabel("Segvārds").fill(USER);
  await page.getByRole("button", { name: "Ienākt" }).click();
  await page.waitForLoadState("networkidle");
  if (await page.getByRole("heading", { name: /Kas tev patīk/ }).isVisible()) {
    await page.getByRole("button", { name: "Web" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: /^Uzlikt: / }).first().click();
    await page.getByRole("button", { name: "Pielīmēt" }).click();
    await page.waitForURL(/\/g\//);
  }
  await page.goto(`${BASE}/g/${CLUB}/cats`, { waitUntil: "networkidle" });
  const join = page.getByRole("button", { name: "Iekšā", exact: true });
  if (await join.first().isVisible()) {
    await join.first().click();
    await page.getByRole("textbox", { name: /^Ziņa kanālā / }).waitFor();
  }
}

async function shot(page: Page, n: number, name: string, width: number) {
  await page.waitForTimeout(SETTLE_MS);
  const file = `${OUT}/${n}-${name}-${width}.png`;
  await page.screenshot({ path: file });
  console.log("ok", file);
}

// Tēma no testa lietotāja un ziņojums par to no demo lietotāja.
async function seed(): Promise<{ postId: string }> {
  const db = await connectDb();
  try {
    await db.query("update profiles set is_global_admin = true where username = $1", [USER]);
    const post = await db.query<{ id: string }>(
      `insert into posts (club_id, author_id, title, body, tags)
       select c.id, p.id, $3, 'Gribu uztaisīt galeriju ar 3 kolonnām. Ar ko sākt?', '{jautājums}'
       from clubs c, profiles p where c.slug = $1 and p.username = $2 returning id`,
      [CLUB, USER, TITLE],
    );
    await db.query(
      `insert into reports (reporter_id, target_type, target_id, reason)
       select id, 'post', $1, 'Surogātpasts: tā pati tēma trīs reizes' from profiles where is_demo order by username limit 1`,
      [post.rows[0].id],
    );
    return { postId: post.rows[0].id };
  } finally {
    await db.end();
  }
}

async function unseed(postId: string) {
  const db = await connectDb();
  try {
    await db.query("delete from reports where target_id = $1", [postId]);
    await db.query("update profiles set is_global_admin = false where username = $1", [USER]);
  } finally {
    await db.end();
  }
}

async function main() {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "lv-LV", reducedMotion: "reduce" });
  const page = await context.newPage();
  await login(page);
  const { postId } = await seed();
  try {
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      await page.goto(`${BASE}/g/${CLUB}/forums/${postId}`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: "Dzēst tēmu" }).click();
      await page.getByRole("dialog").waitFor();
      await shot(page, width === 390 ? 54 : 55, "dzest-temu", width);
      await page.keyboard.press("Escape");
      await page.goto(`${BASE}/admin`, { waitUntil: "networkidle" });
      await page.getByText(TITLE).first().scrollIntoViewIfNeeded();
      await shot(page, width === 390 ? 56 : 57, "admin-zinojums", width);
    }
  } finally {
    await unseed(postId);
    await browser.close();
    await cleanupTestUsers();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

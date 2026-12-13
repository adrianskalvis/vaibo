// Dokumentācijas attēli 181 līdz 184 (IZMAINAS.md 33. nodaļa, nakts 4 cikls 3): balvu kartītes pogas 390 un 1440 px, tumšais un gaišais režīms.
// Testa lietotājs ienāk caur /dev-login, dabū 600 XP (dažas balvas pieejamas, dažas ne) tieši datubāzē un pēc attēliem tiek izdzēsts.
// Palaišana: npm run dev, tad npx tsx scripts/docs/k3-screens.ts.
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";
import { connectDb } from "../demo/env";
import { cleanupTestUsers } from "../test-cleanup";

const BASE = process.env.SCREENS_BASE ?? "http://localhost:3000";
const OUT = "docs/dokumentacijai/atteli";
const QA = "docs/screens/k3";
const XP_FOR_SHOTS = 600;
const USERNAME = `e2e-k3${Date.now().toString(36)}`;

const SHOTS = [
  { n: 181, width: 390, theme: "dark" },
  { n: 182, width: 1440, theme: "dark" },
  { n: 183, width: 390, theme: "light" },
  { n: 184, width: 1440, theme: "light" },
];

async function signIn(page: Page): Promise<void> {
  await page.goto(`${BASE}/dev-login`);
  await page.getByLabel("Segvārds").fill(USERNAME);
  await page.getByRole("button", { name: "Ienākt" }).click();
  await page.getByRole("button", { name: "Web" }).click();
  await page.getByRole("button", { name: "Tālāk" }).click();
  await page.getByRole("button", { name: "Tālāk" }).click();
  await page.getByRole("button", { name: /^Uzlikt: / }).first().click();
  await page.getByRole("button", { name: "Pielīmēt" }).click();
  await page.waitForURL(/\/g\/[^/]+\/cats$/);
}

async function giveXp(): Promise<void> {
  const db = await connectDb();
  try {
    await db.query("update profiles set xp = $1 where username = $2", [XP_FOR_SHOTS, USERNAME]);
  } finally {
    await db.end();
  }
}

async function run(): Promise<void> {
  mkdirSync(QA, { recursive: true });
  const browser = await chromium.launch();
  try {
    const login = await browser.newContext();
    await signIn(await login.newPage());
    await giveXp();
    const state = await login.storageState();
    await login.close();
    for (const s of SHOTS) {
      const phone = s.width < 600;
      const context = await browser.newContext({
        viewport: { width: s.width, height: phone ? 844 : 900 },
        storageState: state,
        locale: "lv-LV",
        reducedMotion: "reduce",
        isMobile: phone,
        hasTouch: phone,
      });
      await context.addCookies([{ name: "theme", value: s.theme, url: BASE }]);
      const page = await context.newPage();
      await page.goto(`${BASE}/balvas`, { waitUntil: "networkidle" });
      await page.getByRole("region", { name: "Balvu plaukts" }).scrollIntoViewIfNeeded();
      const file = `balvas-poga-${s.theme === "light" ? "gaiss-" : ""}${s.width}.png`;
      await page.screenshot({ path: `${OUT}/${s.n}-${file}` });
      await page.screenshot({ path: `${QA}/${file}` });
      console.log("ok", `${OUT}/${s.n}-${file}`);
      await context.close();
    }
  } finally {
    await browser.close();
    await cleanupTestUsers();
  }
}

run().catch((err: unknown) => {
  console.error(err);
  process.exitCode = 1;
});

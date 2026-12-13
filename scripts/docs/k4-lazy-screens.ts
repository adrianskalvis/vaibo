// Dokumentācijas attēli 186 līdz 189 (IZMAINAS.md 34. nodaļa, BACKLOG punkts 34): logi, kas ielādējas pēc vajadzības.
// Emoji izvēlne čatā un Cmd+K meklēšana atveras tāpat kā agrāk, bet to JS ielādējas pēc lapas `load`.
// Palaišana: npm run build, PORT=3100 npm start, PERF_COOKIE_OUT=/tmp/vaibo-perf/cookie npm run perf,
// tad npx tsx scripts/docs/k4-lazy-screens.ts. Pēc tam: PERF_SIGN_OUT=/tmp/vaibo-perf/cookie npm run perf.
import { mkdirSync, readFileSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";

const BASE = process.env.SCREENS_BASE ?? "http://localhost:3100";
const COOKIE_FILE = process.env.PERF_COOKIE_FILE ?? "/tmp/vaibo-perf/cookie";
const OUT = "docs/dokumentacijai/atteli";
const QA = "docs/screens/atrums";

const cookies = readFileSync(COOKIE_FILE, "utf8")
  .split("; ")
  .filter(Boolean)
  .map((c) => ({ name: c.slice(0, c.indexOf("=")), value: c.slice(c.indexOf("=") + 1), domain: "localhost", path: "/" }));

const openEmoji = async (page: Page) => {
  await page.getByRole("button", { name: "Ielikt emoji" }).first().click();
  await page.getByRole("dialog").getByRole("searchbox").or(page.getByRole("dialog").getByRole("textbox")).first().waitFor();
};
const openSearch = async (page: Page) => {
  await page.keyboard.press("ControlOrMeta+k");
  await page.getByRole("dialog").waitFor();
};

const SHOTS = [
  { n: 186, name: "cats-emoji", width: 390, act: openEmoji },
  { n: 187, name: "cats-emoji", width: 1440, act: openEmoji },
  { n: 188, name: "cats-meklesana", width: 390, act: openSearch },
  { n: 189, name: "cats-meklesana", width: 1440, act: openSearch },
];

async function run() {
  mkdirSync(QA, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const s of SHOTS) {
      const phone = s.width < 600;
      const context = await browser.newContext({
        viewport: { width: s.width, height: phone ? 844 : 900 },
        locale: "lv-LV",
        timezoneId: "Europe/Riga",
        reducedMotion: "reduce",
        isMobile: phone,
        hasTouch: phone,
      });
      await context.addCookies(cookies);
      const page = await context.newPage();
      await page.goto(`${BASE}/g/vtdt-web/cats`, { waitUntil: "load" });
      await s.act(page);
      await page.waitForTimeout(600);
      const file = `${s.name}-${s.width}.png`;
      await page.screenshot({ path: `${OUT}/${s.n}-${file}` });
      await page.screenshot({ path: `${QA}/${file}` });
      console.log("ok", `${OUT}/${s.n}-${file}`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

run().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

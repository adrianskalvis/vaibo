// Dokumentācijas attēli 177 līdz 180 (IZMAINAS.md 32. nodaļa, BACKLOG punkts 34): čats un balvas 390 un 1440 px.
// Attēls tiek uzņemts tūlīt pēc HTML (bez JS), lai redz, ka čats jau ir atvērts apakšā.
// Palaišana: npm run build, PORT=3100 npm start, PERF_COOKIE_OUT=/tmp/vaibo-perf/cookie npm run perf,
// tad npx tsx scripts/docs/perf-phone-screens.ts. Pēc tam: PERF_SIGN_OUT=/tmp/vaibo-perf/cookie npm run perf.
import { mkdirSync, readFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const BASE = process.env.SCREENS_BASE ?? "http://localhost:3100";
const COOKIE_FILE = process.env.PERF_COOKIE_FILE ?? "/tmp/vaibo-perf/cookie";
const OUT = "docs/dokumentacijai/atteli";
const QA = "docs/screens/atrums";

const cookies = readFileSync(COOKIE_FILE, "utf8")
  .split("; ")
  .filter(Boolean)
  .map((c) => ({ name: c.slice(0, c.indexOf("=")), value: c.slice(c.indexOf("=") + 1), domain: "localhost", path: "/" }));

const SHOTS = [
  { n: 177, name: "cats-bez-js", path: "/g/vtdt-web/cats", width: 390, js: false },
  { n: 178, name: "cats-bez-js", path: "/g/vtdt-web/cats", width: 1440, js: false },
  { n: 179, name: "balvas", path: "/balvas", width: 390, js: true },
  { n: 180, name: "balvas", path: "/balvas", width: 1440, js: true },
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
        javaScriptEnabled: s.js,
      });
      await context.addCookies(cookies);
      const page = await context.newPage();
      await page.goto(`${BASE}${s.path}`, { waitUntil: "load" });
      await page.waitForTimeout(500);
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

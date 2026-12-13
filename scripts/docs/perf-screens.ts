// Dokumentācijas attēli 174 līdz 176 ātrumam: pāreja ar joslu augšā (dators) un atvērtās lapas (IZMAINAS.md 31. nodaļa, BACKLOG punkts 34).
// Palaišana: npm run build, PORT=3100 npm start, PERF_COOKIE_OUT=/tmp/vaibo-perf/cookie npm run perf,
// tad npx tsx scripts/docs/perf-screens.ts. Sīkdatnes failu pēc tam izraksta: PERF_SIGN_OUT=<fails> npm run perf.
import { readFileSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";

const BASE = process.env.SCREENS_BASE ?? "http://localhost:3100";
const COOKIE_FILE = process.env.PERF_COOKIE_FILE ?? "/tmp/vaibo-perf/cookie";
const OUT = "docs/dokumentacijai/atteli";
const QA = "docs/screens/atrums";
// Servera atbildi pārejai aizkavē, lai ielādes stāvoklis paliek ekrānā uzņemšanas brīdī.
const RSC_DELAY_MS = 4000;
const BAR_WAIT_MS = 400;

const cookies = readFileSync(COOKIE_FILE, "utf8")
  .split("; ")
  .filter(Boolean)
  .map((c) => ({ name: c.slice(0, c.indexOf("=")), value: c.slice(c.indexOf("=") + 1), domain: "localhost", path: "/" }));

async function save(page: Page, n: number, name: string, width: number) {
  await page.screenshot({ path: `${OUT}/${n}-${name}-${width}.png` });
  await page.screenshot({ path: `${QA}/${name}-${width}.png` });
  console.log("ok", `${OUT}/${n}-${name}-${width}.png`);
}

async function run() {
  const browser = await chromium.launch();
  try {
    for (const [i, width] of [1440, 390].entries()) {
      const phone = width < 600;
      const context = await browser.newContext({
        viewport: { width, height: phone ? 844 : 900 },
        locale: "lv-LV",
        timezoneId: "Europe/Riga",
        reducedMotion: "reduce",
        hasTouch: phone,
        isMobile: phone,
      });
      await context.addCookies(cookies);
      const page = await context.newPage();
      await page.goto(`${BASE}/g/vtdt-web/pasakumi`, { waitUntil: "networkidle" });
      // Aizkavē arī iepriekšielādi, citādi telefonā pāreja ir tūlītēja un joslu nevar nofotografēt.
      await page.route(/[?&]_rsc=/, async (route) => {
        await new Promise((resolve) => setTimeout(resolve, RSC_DELAY_MS));
        // Lapa jau var būt aizvērta vai maršruts noņemts: tad pieprasījums vairs nav jāturpina.
        await route.continue().catch(() => undefined);
      });
      // Dators: čats kreisajā kanālu joslā. Telefons: "Forums" apakšējā joslā (kanāli tur ir izvēlnē).
      const target = phone ? "/g/vaibo/forums" : "/g/vtdt-web/cats";
      await page.locator(`a[href="${target}"]:visible`).first().click();
      await page.waitForTimeout(BAR_WAIT_MS);
      // Telefonā "Forums" apakšējā joslā ir iepriekšielādēts (prefetch), pāreja ir tūlītēja un josla neparādās.
      if (!phone) await save(page, 174, "pareja", width);
      await page.unroute(/[?&]_rsc=/);
      await page.waitForURL((url) => url.pathname === target);
      // Saturs straumējas aiz Suspense: čatā gaida ziņu lauku, forumā pogu "Jauna tēma".
      const ready = phone ? page.getByRole("button", { name: "Jauna tēma" }) : page.getByTestId("chat-file-input");
      await ready.first().waitFor({ state: "attached", timeout: 30_000 });
      await page.waitForLoadState("networkidle");
      await save(page, 175 + i, phone ? "forums-ieladets" : "cats-ieladets", width);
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

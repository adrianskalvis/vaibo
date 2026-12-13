// Ātruma mērījums produkcijas būvei (BACKLOG punkts 34).
// Palaišana: npm run build, tad PORT=3100 VAIBO_PERF_LOG=1 npm start, tad npm run perf.
// Katrai lapai: servera atbilde (TTFB, mediāna no 5), HTML izmērs, pārlūkā FCP, LCP un JS apjoms (saspiests).
import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { chromium, type Cookie } from "@playwright/test";

const BASE = process.env.PERF_BASE ?? "http://localhost:3100";
const RUNS = 5;

const pagesFor = (user: string) => (process.argv.slice(2).length ? process.argv.slice(2) : [
  "/",
  "/atklat",
  "/g/vaibo/forums",
  "/g/vtdt-web/cats",
  "/g/vtdt-web/pasakumi",
  "/g/vtdt-web/projekti",
  "/balvas",
  "/vaibo-plus",
  "/compilo",
  "/draugi",
  "/mani-pasakumi",
  `/u/${user}`,
]);

const env = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} nav iestatīts`);
  return value;
};

// Ienāk kā demo lietotājs ar vienreizēju saiti (admin generateLink), paroli nemaina un nedrukā.
// Lietotājs pēc noklusējuma: pirmais demo kapteinis grupā vtdt-web.
async function sessionCookies(): Promise<{ user: string; cookies: { name: string; value: string }[] }> {
  const url = env("NEXT_PUBLIC_SUPABASE_URL");
  const admin = createClient(url, env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
  const username = process.env.PERF_USER ?? (await defaultUser(admin));
  const { data: profile } = await admin.from("profiles").select("id, is_demo").eq("username", username).single();
  if (!profile) throw new Error(`Lietotājs ${username} nav atrasts`);
  // Tikai demo lietotājs: skripts nekad neienāk īsta cilvēka kontā.
  if (!profile.is_demo) throw new Error(`Lietotājs ${username} nav demo lietotājs`);
  const { data: authUser } = await admin.auth.admin.getUserById(profile.id);
  const email = authUser.user?.email;
  if (!email) throw new Error(`Lietotājam ${username} nav e-pasta`);
  const { data: link, error: linkError } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (linkError) throw new Error(`Saite neizdevās: ${linkError.message}`);
  let jar: { name: string; value: string }[] = [];
  const sb = createServerClient(url, env("NEXT_PUBLIC_SUPABASE_ANON_KEY"), {
    cookies: {
      getAll: () => jar,
      setAll: (list) => {
        jar = [...jar.filter((c) => !list.some((n) => n.name === c.name)), ...list.map(({ name, value }) => ({ name, value }))];
      },
    },
  });
  const { error } = await sb.auth.verifyOtp({ type: "magiclink", token_hash: link.properties.hashed_token });
  if (error) throw new Error(`Ienākšana neizdevās: ${error.message}`);
  return { user: username, cookies: jar.filter((c) => c.value) };
}

async function defaultUser(admin: SupabaseClient): Promise<string> {
  const { data: club } = await admin.from("clubs").select("id").eq("slug", "vtdt-web").single();
  const { data } = await admin
    .from("club_members")
    .select("profiles!inner(username, is_demo, onboarded_at)")
    .eq("club_id", club?.id)
    .eq("role", "admin")
    .eq("profiles.is_demo", true)
    .not("profiles.onboarded_at", "is", null)
    .limit(1)
    .single();
  const username = (data?.profiles as unknown as { username: string } | undefined)?.username;
  if (!username) throw new Error("Demo kapteinis grupā vtdt-web nav atrasts");
  return username;
}

const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

async function serverTiming(path: string, cookieHeader: string) {
  const ttfb: number[] = [];
  let bytes = 0;
  let status = 0;
  for (let i = 0; i < RUNS + 1; i++) {
    const started = performance.now();
    const res = await fetch(`${BASE}${path}`, { headers: { cookie: cookieHeader }, redirect: "manual" });
    const first = performance.now() - started;
    const body = await res.arrayBuffer();
    status = res.status;
    bytes = body.byteLength;
    if (i > 0) ttfb.push(first); // pirmais pieprasījums iesilda serveri
  }
  return { status, ttfb: Math.round(median(ttfb)), kb: Math.round(bytes / 1024) };
}

// Izraksta sesiju no sīkdatnes faila (visas šī demo lietotāja sesijas), lai mērījumu tokeni vairs neder.
async function signOut(file: string) {
  const jar = readFileSync(file, "utf8")
    .split("; ")
    .filter(Boolean)
    .map((c) => ({ name: c.slice(0, c.indexOf("=")), value: c.slice(c.indexOf("=") + 1) }));
  await signOutCookies(jar);
  writeFileSync(file, "");
}

// Izraksta visas šī demo lietotāja sesijas, lai mērījuma tokeni vairs neder.
async function signOutCookies(initial: { name: string; value: string }[]) {
  let jar = initial;
  const sb = createServerClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("NEXT_PUBLIC_SUPABASE_ANON_KEY"), {
    cookies: {
      getAll: () => jar,
      setAll: (list) => {
        jar = list.map(({ name, value }) => ({ name, value }));
      },
    },
  });
  const { error } = await sb.auth.signOut({ scope: "global" });
  if (error) throw new Error(`Izrakstīšanās neizdevās: ${error.message}`);
}

async function main() {
  if (process.env.PERF_SIGN_OUT) return signOut(process.env.PERF_SIGN_OUT);
  const { user, cookies } = await sessionCookies();
  console.error("lietotājs", user);
  // Sīkdatne curl mērījumiem. Fails paliek ārpus repozitorija, saturs netiek drukāts.
  if (process.env.PERF_COOKIE_OUT) {
    writeFileSync(process.env.PERF_COOKIE_OUT, cookies.map((c) => `${c.name}=${c.value}`).join("; "), { mode: 0o600 });
    chmodSync(process.env.PERF_COOKIE_OUT, 0o600); // mode der tikai jaunam failam
    return;
  }
  const cookieHeader = cookies.map((c) => `${c.name}=${c.value}`).join("; ");
  if (process.env.PERF_LCP_TRACE) {
    await lcpTrace(cookies, pagesFor(user));
    return signOutCookies(cookies);
  }
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "lv-LV" });
  await context.addCookies(cookies.map((c): Cookie => ({ ...c, domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" })));
  const rows: string[] = ["| Lapa | Statuss | TTFB ms | HTML KB | FCP ms | LCP ms | JS KB |", "|---|---|---|---|---|---|---|"];
  for (const path of pagesFor(user)) {
    const server = await serverTiming(path, cookieHeader);
    const page = await context.newPage();
    await page.addInitScript(() => {
      (window as unknown as { __lcp: number }).__lcp = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) (window as unknown as { __lcp: number }).__lcp = e.startTime;
      }).observe({ type: "largest-contentful-paint", buffered: true });
    });
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    const m = await page.evaluate(() => {
      const fcp = performance.getEntriesByName("first-contentful-paint")[0]?.startTime ?? 0;
      const js = performance
        .getEntriesByType("resource")
        .filter((r) => (r as PerformanceResourceTiming).initiatorType === "script" || r.name.endsWith(".js"))
        .reduce((sum, r) => sum + (r as PerformanceResourceTiming).encodedBodySize, 0);
      return { fcp: Math.round(fcp), lcp: Math.round((window as unknown as { __lcp: number }).__lcp), js: Math.round(js / 1024) };
    });
    await page.close();
    rows.push(`| \`${path}\` | ${server.status} | ${server.ttfb} | ${server.kb} | ${m.fcp} | ${m.lcp} | ${m.js} |`);
    console.error("ok", path);
  }
  await browser.close();
  console.log(rows.join("\n"));
}

// PERF_LCP_TRACE=1: telefona skatā (390 px, 4x lēnāks CPU) izdrukā katru LCP kandidātu ar laiku un elementu.
// Lighthouse LCP aprēķinā ņem visu, kas notika pirms pēdējā kandidāta, tāpēc vēls kandidāts maksā dārgi.
async function lcpTrace(cookies: { name: string; value: string }[], paths: string[]) {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, locale: "lv-LV" });
  await context.addCookies(cookies.map((c): Cookie => ({ ...c, domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" })));
  for (const path of paths) {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.addInitScript(() => {
      const w = window as unknown as { __lcpLog: string[] };
      w.__lcpLog = [];
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as (PerformanceEntry & { element?: Element; size: number })[]) {
          const el = e.element;
          // Bez elementa teksta: tas var būt čata ziņa.
          const label = el ? `${el.tagName.toLowerCase()}.${String(el.className).slice(0, 60)}` : "?";
          w.__lcpLog.push(`${Math.round(e.startTime)} ms, ${e.size} px2, ${label}`);
        }
      }).observe({ type: "largest-contentful-paint", buffered: true });
    });
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    const log = await page.evaluate(() => (window as unknown as { __lcpLog: string[] }).__lcpLog);
    console.log(`${path}\n  ${log.join("\n  ")}`);
    await page.close();
  }
  await browser.close();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});

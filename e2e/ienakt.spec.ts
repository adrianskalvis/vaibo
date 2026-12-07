import { expect, test } from "@playwright/test";
import { envValue } from "../scripts/demo/env";

// BACKLOG punkts 2: ienākšana nekad nerāda Supabase JSON kļūdu.
const PROVIDERS = [
  { id: "discord", label: "Ienākt ar Discord", host: "discord.com" },
  { id: "github", label: "Ienākt ar GitHub", host: "github.com" },
  { id: "google", label: "Ienākt ar Google", host: "accounts.google.com" },
] as const;

async function enabledProviders(): Promise<Record<string, boolean>> {
  const url = envValue("NEXT_PUBLIC_SUPABASE_URL");
  const res = await fetch(`${url}/auth/v1/settings`, {
    headers: { apikey: envValue("NEXT_PUBLIC_SUPABASE_ANON_KEY") },
  });
  expect(res.ok).toBe(true);
  const body = (await res.json()) as { external: Record<string, boolean> };
  return body.external;
}

test("ienākšanas pogas atbilst Supabase iestatījumiem", async ({ page, request }) => {
  const external = await enabledProviders();
  console.log("ieslēgtie:", PROVIDERS.filter((p) => external[p.id]).map((p) => p.id).join(", ") || "neviens");

  for (const provider of PROVIDERS) {
    await test.step(provider.id, async () => {
      await page.goto("/ienakt");
      const button = page.getByRole("button", { name: new RegExp(provider.label) });
      if (!external[provider.id]) {
        await expect(button).toBeDisabled();
        await expect(button).toContainText("drīz");
        return;
      }
      await expect(button).toBeEnabled();
      // Supabase authorize adresi noķer un neatver, lai tests neiet uz Discord vai GitHub.
      let authorizeUrl = "";
      await page.route("**/auth/v1/authorize**", (route) => {
        authorizeUrl = route.request().url();
        return route.fulfill({ status: 200, contentType: "text/plain", body: "ok" });
      });
      await button.click();
      await expect.poll(() => authorizeUrl).toContain(`provider=${provider.id}`);
      await page.unroute("**/auth/v1/authorize**");

      // Pati Supabase atbilde: pāradresācija pie nodrošinātāja, nevis {"code":400,...}.
      const res = await request.get(authorizeUrl, { maxRedirects: 0 });
      expect(res.status()).toBe(302);
      expect(new URL(res.headers()["location"] ?? "").hostname).toContain(provider.host);
      const cookies = await page.context().cookies();
      expect(cookies.find((c) => c.name === "vaibo_oauth")?.value).toBe(provider.id);
    });
  }
});

test("callback kļūdas ved uz lapu ar pogu atpakaļ", async ({ page, context, baseURL }) => {
  // Next.js maršruta paziņotājs arī ir role=alert, tāpēc ņem tieši kļūdas rindkopu.
  const alert = page.locator("p[role=alert][data-reason]");

  await test.step("lietotājs atcēla Discord logā", async () => {
    await context.addCookies([{ name: "vaibo_oauth", value: "discord", url: baseURL! }]);
    await page.goto("/auth/callback?error=access_denied&error_code=access_denied&error_description=The+resource+owner+denied");
    await expect(page).toHaveURL(/\/ienakt\/kluda\?iemesls=atcelts&kas=discord/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Ienākšana");
    await expect(alert).toContainText("Discord logā");
    await expect(page.locator("body")).not.toContainText("resource owner");
    await expect(page.locator("body")).not.toContainText('"code"');
    const cookies = await context.cookies();
    expect(cookies.find((c) => c.name === "vaibo_oauth")).toBeUndefined();
  });

  await test.step("poga atpakaļ ved uz ienākšanu", async () => {
    await page.getByRole("link", { name: "Ienākt vēlreiz" }).click();
    await expect(page).toHaveURL(/\/ienakt$/);
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Ienāc ar kontu");
  });

  await test.step("callback bez koda", async () => {
    await page.goto("/auth/callback");
    await expect(page).toHaveURL(/iemesls=kods/);
    await expect(alert).toContainText("pārtrūka pusceļā");
  });

  await test.step("callback ar nederīgu kodu", async () => {
    await page.goto("/auth/callback?code=nederigs-kods");
    await expect(page).toHaveURL(/iemesls=sesija/);
    await expect(alert).toContainText("pārtrūka pusceļā");
  });

  await test.step("Supabase kļūda uz sākumlapas adresi", async () => {
    await page.goto("/?error=server_error&error_description=Database+error+saving+new+user");
    await expect(page).toHaveURL(/\/ienakt\/kluda\?iemesls=cits/);
    await expect(page.locator("body")).not.toContainText("Database error");
  });

  await test.step("svešs teksts URL netiek parādīts", async () => {
    await page.goto("/ienakt/kluda?iemesls=%3Cscript%3Ealert(1)%3C%2Fscript%3E&kas=%3Cimg%3E");
    await expect(alert).toHaveText("Kaut kas nogāja greizi. Pamēģini vēlreiz pēc minūtes.");
    await expect(page.locator("body")).not.toContainText("<script>");
  });
});

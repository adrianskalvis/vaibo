"use server";

import { createHmac } from "node:crypto";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { flags, serverEnv } from "@/lib/env";
import { landingPath } from "@/lib/data/landing";

const providers = z.enum(["discord", "github", "google"]);
const SCOPES: Record<z.infer<typeof providers>, string | undefined> = {
  // guilds.join ļauj pievienot lietotāju Vaibo Discord serverim
  discord: "identify email guilds.join",
  github: "read:user user:email",
  google: undefined,
};

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return host ? `${proto}://${host}` : serverEnv.siteUrl;
}

export async function signInWith(provider: string) {
  const parsed = providers.safeParse(provider);
  if (!parsed.success) redirect("/ienakt?kluda=nodrosinatajs");
  const sb = await createClient();
  const { data, error } = await sb.auth.signInWithOAuth({
    provider: parsed.data,
    options: { redirectTo: `${await origin()}/auth/callback`, scopes: SCOPES[parsed.data] },
  });
  if (error || !data.url) {
    console.error("signInWith", parsed.data, error?.message);
    redirect(`/ienakt?kluda=${parsed.data}`);
  }
  redirect(data.url);
}

export async function signOut() {
  const sb = await createClient();
  await sb.auth.signOut();
  redirect("/");
}

// Izstrādes ienākšana Playwright testiem. Strādā tikai NODE_ENV=development.
const devSchema = z.string().trim().toLowerCase().regex(/^[a-z0-9_.-]{2,24}$/, "Vārds: 2 līdz 24 latīņu burti vai cipari.");

function devPassword(email: string) {
  // Parole nav glabāta nekur: to atvasina no servisa atslēgas.
  return createHmac("sha256", serverEnv.serviceRoleKey).update(`dev:${email}`).digest("base64url");
}

export async function devLogin(_: unknown, form: FormData): Promise<{ error: string } | null> {
  if (!flags.devLogin) return { error: "Pieejams tikai izstrādē." };
  const parsed = devSchema.safeParse(form.get("username"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Nepareizs vārds." };
  const username = parsed.data;
  const email = `${username}@dev.vaibo.test`;
  const password = devPassword(email);
  const sb = await createClient();

  let { data: session, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) {
    const admin = createAdminClient();
    const created = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { user_name: username },
    });
    if (created.error) {
      console.error("devLogin create", created.error.message);
      return { error: "Neizdevās izveidot testa lietotāju." };
    }
    ({ data: session, error } = await sb.auth.signInWithPassword({ email, password }));
    if (error || !session.user) return { error: "Neizdevās ienākt." };
  }
  // Servera darbība nevar pāradresēt uz maršruta apstrādātāju /sakums: klienta adrese paliktu /sakums,
  // un nākamā darbība sūtītu POST uz GET maršrutu. Tāpēc galamērķi aprēķina šeit.
  const next = String(form.get("next") || "");
  // Tikai lokāls ceļš: "/\evil.com" pārlūks lasa kā "//evil.com".
  const safeNext = /^\/(?![/\\])/.test(next) && next !== "/sakums" ? next : null;
  redirect(safeNext ?? (await landingPath(sb, session.user!.id)));
}

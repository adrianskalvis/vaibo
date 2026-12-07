import "server-only";
import { flags, serverEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

const API = "https://discord.com/api/v10";

async function discordFetch(path: string, init: RequestInit) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bot ${serverEnv.discordBotToken}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
    cache: "no-store",
  });
  if (!res.ok && res.status !== 204) {
    console.error("discord", path, res.status, (await res.text()).slice(0, 200));
  }
  return res;
}

// Ienākot ar Discord: pievieno Vaibo serverim ar lietotāja OAuth žetonu (scope guilds.join).
export async function addToGuild(discordUserId: string, accessToken: string) {
  if (!flags.discordBot || !discordUserId || !accessToken) return false;
  const res = await discordFetch(`/guilds/${serverEnv.discordGuildId}/members/${discordUserId}`, {
    method: "PUT",
    body: JSON.stringify({ access_token: accessToken }),
  });
  return res.ok;
}

// Pievienojies grupai: saņem grupas Discord lomu. Ja lomas vēl nav, bots to izveido.
export async function addGuildRole(userId: string, clubId: string) {
  if (!flags.discordBot) return false;
  try {
    const admin = createAdminClient();
    const [{ data: profile }, { data: club }] = await Promise.all([
      admin.from("profiles").select("discord_id").eq("id", userId).single(),
      admin.from("clubs").select("id, name, discord_role_id").eq("id", clubId).single(),
    ]);
    if (!profile?.discord_id || !club) return false;
    let roleId = club.discord_role_id as string | null;
    if (!roleId) {
      const res = await discordFetch(`/guilds/${serverEnv.discordGuildId}/roles`, {
        method: "POST",
        body: JSON.stringify({ name: club.name, mentionable: true }),
      });
      if (!res.ok) return false;
      roleId = ((await res.json()) as { id: string }).id;
      await admin.from("clubs").update({ discord_role_id: roleId }).eq("id", club.id);
    }
    const res = await discordFetch(`/guilds/${serverEnv.discordGuildId}/members/${profile.discord_id}/roles/${roleId}`, {
      method: "PUT",
    });
    return res.ok;
  } catch (err) {
    console.error("addGuildRole", err);
    return false;
  }
}

// Paziņojums uz Discord kanālu ar saiti atpakaļ uz Vaibo. Tikai uz DISCORD_WEBHOOK_URL.
export async function notifyDiscord(kind: "pasākums" | "tēma" | "projekts", title: string, path: string) {
  if (!flags.discordWebhook) return false;
  const labels = { pasākums: "Jauns pasākums", tēma: "Jauna tēma forumā", projekts: "Jauns projekts" };
  try {
    const res = await fetch(serverEnv.discordWebhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "Vaibo",
        allowed_mentions: { parse: [] },
        content: `**${labels[kind]}:** ${title.slice(0, 180)}\n${serverEnv.siteUrl}${path}`,
      }),
    });
    return res.ok;
  } catch (err) {
    console.error("notifyDiscord", err);
    return false;
  }
}

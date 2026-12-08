"use server";

import { getSession } from "@/lib/data/me";
import type { ActionResult } from "@/lib/types";

export type SearchKind = "person" | "group" | "topic" | "event";

export interface SearchHit {
  kind: SearchKind;
  id: string;
  label: string;
  hint: string | null;
  href: string;
  // Tikai cilvēkiem: avatāra attēls rezultātu sarakstā.
  avatar?: string | null;
}

const PER_TYPE = 5;
const MAX_QUERY = 60;

// ilike rakstā % un _ ir aizstājējzīmes, PostgREST `*` pārvērš par %. Lietotāja tekstā tās ir parastas rakstzīmes.
function likePattern(raw: string): string {
  const escaped = raw.replace(/[\\%_*]/g, (c) => `\\${c}`);
  return `%${escaped}%`;
}

type Sb = Awaited<ReturnType<typeof getSession>>["sb"];

async function memberSearch(sb: Sb, pattern: string): Promise<SearchHit[]> {
  const [people, groups, topics, events] = await Promise.all([
    sb.from("profiles").select("id, username, avatar_url").ilike("username", pattern).order("username").limit(PER_TYPE),
    sb.from("clubs").select("id, slug, name, visibility").ilike("name", pattern).order("name").limit(PER_TYPE),
    sb.from("posts").select("id, title, clubs(slug, name)").ilike("title", pattern).is("deleted_at", null).order("created_at", { ascending: false }).limit(PER_TYPE),
    sb.from("events").select("id, title, starts_at, clubs(slug, name)").ilike("title", pattern).order("starts_at", { ascending: false }).limit(PER_TYPE),
  ]);
  for (const r of [people, groups, topics, events]) if (r.error) console.error("search", r.error.message);
  const club = (c: unknown) => (c as { slug: string; name: string } | null) ?? { slug: "", name: "" };
  return [
    ...(people.data ?? []).map((p) => ({ kind: "person" as const, id: p.id, label: p.username, hint: null, href: `/u/${p.username}`, avatar: p.avatar_url })),
    ...(groups.data ?? []).map((g) => ({
      kind: "group" as const,
      id: g.id,
      label: g.name,
      hint: g.visibility === "private" ? "privāta" : null,
      href: `/g/${g.slug}/${g.visibility === "private" ? "cats" : "forums"}`,
    })),
    ...(topics.data ?? []).map((t) => ({ kind: "topic" as const, id: t.id, label: t.title, hint: club(t.clubs).name, href: `/g/${club(t.clubs).slug}/forums/${t.id}` })),
    ...(events.data ?? []).map((e) => ({ kind: "event" as const, id: e.id, label: e.title, hint: club(e.clubs).name, href: `/g/${club(e.clubs).slug}/pasakumi/${e.id}` })),
  ];
}

// Viesis redz tikai publiskās grupas, tēmas un pasākumus (skati public_*). Cilvēkus viesis nemeklē.
async function guestSearch(sb: Sb, pattern: string): Promise<SearchHit[]> {
  const [groups, topics, events] = await Promise.all([
    sb.from("public_clubs").select("id, slug, name").ilike("name", pattern).order("name").limit(PER_TYPE),
    sb.from("public_posts").select("id, club_id, title").ilike("title", pattern).order("created_at", { ascending: false }).limit(PER_TYPE),
    sb.from("public_events").select("id, title, club_slug, club_name").ilike("title", pattern).order("starts_at", { ascending: false }).limit(PER_TYPE),
  ]);
  for (const r of [groups, topics, events]) if (r.error) console.error("search guest", r.error.message);
  const clubIds = [...new Set((topics.data ?? []).map((t) => t.club_id as string))];
  const { data: clubs } = clubIds.length ? await sb.from("public_clubs").select("id, slug, name").in("id", clubIds) : { data: [] };
  const byId = new Map((clubs ?? []).map((c) => [c.id as string, c as { slug: string; name: string }]));
  return [
    ...(groups.data ?? []).map((g) => ({ kind: "group" as const, id: g.id, label: g.name, hint: null, href: `/g/${g.slug}/forums` })),
    ...(topics.data ?? [])
      .filter((t) => byId.has(t.club_id))
      .map((t) => ({ kind: "topic" as const, id: t.id, label: t.title, hint: byId.get(t.club_id)!.name, href: `/g/${byId.get(t.club_id)!.slug}/forums/${t.id}` })),
    ...(events.data ?? []).map((e) => ({ kind: "event" as const, id: e.id, label: e.title, hint: e.club_name, href: `/g/${e.club_slug}/pasakumi/${e.id}` })),
  ];
}

// Cmd+K meklēšana: līdz 5 rezultātiem katram veidam. Ko drīkst redzēt, nosaka RLS.
export async function search(input: unknown): Promise<ActionResult<SearchHit[]>> {
  if (typeof input !== "string") return { ok: false, error: "Ieraksti, ko meklēt." };
  const q = input.trim().slice(0, MAX_QUERY);
  if (q.length < 2) return { ok: true, data: [] };
  const { sb, user } = await getSession();
  try {
    const hits = user ? await memberSearch(sb, likePattern(q)) : await guestSearch(sb, likePattern(q));
    return { ok: true, data: hits };
  } catch (err) {
    console.error("search", err);
    return { ok: false, error: "Meklēšana neizdevās. Pamēģini vēlreiz." };
  }
}

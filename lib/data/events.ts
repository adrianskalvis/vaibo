import "server-only";
import { getSession } from "@/lib/data/me";
import type { ClubColor } from "@/lib/types";

export interface EventView {
  id: string;
  club_id: string;
  club_slug: string;
  club_name: string;
  club_color: ClubColor;
  title: string;
  description: string | null;
  location: string | null;
  starts_at: string;
  opens_at: string;
  seats: number;
  taken: number;
  free: number;
  waitlist: number;
  my_status: "confirmed" | "waitlist" | null;
  // vieta rindā (1 = nākamais) vai vietas numurs biļetē
  my_position: number | null;
}

interface RegRow {
  user_id: string;
  status: string;
  created_at: string;
}

const EVENT_COLUMNS = "id, club_id, title, description, location, starts_at, opens_at, seats, clubs(slug, name, color), registrations(user_id, status, created_at)";

function toView(row: Record<string, unknown>, userId: string | null): EventView {
  const regs = ((row.registrations as RegRow[]) ?? []).slice().sort((a, b) => a.created_at.localeCompare(b.created_at));
  const confirmed = regs.filter((r) => r.status === "confirmed");
  const waiting = regs.filter((r) => r.status === "waitlist");
  const club = row.clubs as { slug: string; name: string; color: ClubColor };
  const mine = userId ? regs.find((r) => r.user_id === userId && r.status !== "cancelled") : undefined;
  const list = mine?.status === "waitlist" ? waiting : confirmed;
  const seats = row.seats as number;
  return {
    id: row.id as string,
    club_id: row.club_id as string,
    club_slug: club?.slug,
    club_name: club?.name,
    club_color: club?.color,
    title: row.title as string,
    description: row.description as string | null,
    location: row.location as string | null,
    starts_at: row.starts_at as string,
    opens_at: row.opens_at as string,
    seats,
    taken: confirmed.length,
    free: Math.max(0, seats - confirmed.length),
    waitlist: waiting.length,
    my_status: (mine?.status as EventView["my_status"]) ?? null,
    my_position: mine ? list.findIndex((r) => r.user_id === userId) + 1 : null,
  };
}

async function guestEvents(filter: { clubId?: string; eventId?: string }) {
  const { sb } = await getSession();
  let q = sb
    .from("public_events")
    .select("id, club_id, club_slug, club_name, club_color, title, description, location, starts_at, opens_at, seats, taken, free, waitlist")
    .gte("starts_at", new Date().toISOString())
    .order("starts_at");
  if (filter.clubId) q = q.eq("club_id", filter.clubId);
  if (filter.eventId) q = q.eq("id", filter.eventId);
  const { data, error } = await q;
  if (error) console.error("guestEvents", error.message);
  return (data ?? []).map((e) => ({ ...e, my_status: null, my_position: null })) as EventView[];
}

export async function getClubEvents(clubId: string): Promise<EventView[]> {
  const { sb, user } = await getSession();
  if (!user) return guestEvents({ clubId });
  const { data, error } = await sb
    .from("events")
    .select(EVENT_COLUMNS)
    .eq("club_id", clubId)
    .gte("starts_at", new Date().toISOString())
    .order("starts_at");
  if (error) console.error("getClubEvents", error.message);
  return (data ?? []).map((row) => toView(row, user.id));
}

export async function getEvent(eventId: string): Promise<EventView | null> {
  const { sb, user } = await getSession();
  if (!user) return (await guestEvents({ eventId }))[0] ?? null;
  const { data } = await sb.from("events").select(EVENT_COLUMNS).eq("id", eventId).maybeSingle();
  return data ? toView(data, user.id) : null;
}

// "Mani pasākumi": biļetes ar vietas numuru vai vietu rindā.
export async function getMyEvents(): Promise<EventView[]> {
  const { sb, user } = await getSession();
  if (!user) return [];
  const { data: mine } = await sb.from("registrations").select("event_id").eq("user_id", user.id).neq("status", "cancelled");
  const ids = (mine ?? []).map((r) => r.event_id as string);
  if (!ids.length) return [];
  const { data } = await sb.from("events").select(EVENT_COLUMNS).in("id", ids).order("starts_at");
  return (data ?? []).map((row) => toView(row, user.id));
}

// Sākumlapai: tuvākie publiskie pasākumi ar īstu vietu skaitītāju.
export async function getUpcomingPublicEvents(limit = 10): Promise<EventView[]> {
  return (await guestEvents({})).slice(0, limit);
}

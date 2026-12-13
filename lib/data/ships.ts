import "server-only";
import { getSession } from "@/lib/data/me";
import type { ClubColor } from "@/lib/types";

export interface ShipView {
  id: string;
  title: string;
  description: string | null;
  repo_url: string;
  demo_url: string | null;
  author: string;
  club_slug: string | null;
  club_name: string | null;
  club_color: ClubColor | null;
  created_at: string;
  status: "pending" | "approved" | "rejected";
}

const PUBLIC_COLUMNS = "id, title, description, repo_url, demo_url, author, club_slug, club_name, club_color, created_at";

// Apstiprinātie projekti (visiem) un paša iesniegtie, kas vēl gaida.
export async function getShips(opts: { clubSlug?: string; limit?: number } = {}): Promise<ShipView[]> {
  const { sb, user } = await getSession();
  let q = sb.from("public_ships").select(PUBLIC_COLUMNS).order("created_at", { ascending: false }).limit(opts.limit ?? 40);
  if (opts.clubSlug) q = q.eq("club_slug", opts.clubSlug);
  const { data, error } = await q;
  if (error) console.error("getShips", error.message);
  const approved = (data ?? []).map((s) => ({ ...s, status: "approved" as const })) as ShipView[];

  if (!user) return approved;
  let own = sb.from("ships").select(OWN_COLUMNS).eq("user_id", user.id).neq("status", "approved");
  if (opts.clubSlug) own = own.eq("clubs.slug", opts.clubSlug);
  const { data: mine } = await own;
  const pending = (mine ?? []).filter((s) => !opts.clubSlug || s.clubs).map((s) => ownShipView(s as unknown as OwnShipRow));
  return [...pending, ...approved];
}

const OWN_COLUMNS =
  "id, title, description, repo_url, demo_url, created_at, status, clubs(slug, name, color), profiles!ships_user_id_fkey(username)";

type OwnShipRow = {
  id: string;
  title: string;
  description: string | null;
  repo_url: string;
  demo_url: string | null;
  created_at: string;
  status: string;
  clubs: { slug: string; name: string; color: ClubColor } | null;
  profiles: { username: string } | null;
};

function ownShipView(s: OwnShipRow): ShipView {
  return {
    id: s.id,
    title: s.title,
    description: s.description,
    repo_url: s.repo_url,
    demo_url: s.demo_url,
    author: s.profiles?.username ?? "tu",
    club_slug: s.clubs?.slug ?? null,
    club_name: s.clubs?.name ?? null,
    club_color: s.clubs?.color ?? null,
    created_at: s.created_at,
    status: s.status as ShipView["status"],
  };
}

// Viens projekts lapai /projekts/[id]: apstiprināts (visiem) vai paša iesniegts, kas vēl gaida.
export async function getShip(id: string): Promise<ShipView | null> {
  const { sb, user } = await getSession();
  const { data, error } = await sb.from("public_ships").select(PUBLIC_COLUMNS).eq("id", id).maybeSingle();
  if (error) console.error("getShip", error.message);
  if (data) return { ...(data as Omit<ShipView, "status">), status: "approved" };
  if (!user) return null;
  const { data: own } = await sb.from("ships").select(OWN_COLUMNS).eq("id", id).eq("user_id", user.id).maybeSingle();
  return own ? ownShipView(own as unknown as OwnShipRow) : null;
}

// Cik projektu ienākušais lietotājs šodien vēl var iesniegt (rpc_ships_left_today, Rīgas diena). null: nevar nolasīt.
export async function getShipsLeftToday(): Promise<number | null> {
  const { sb, user } = await getSession();
  if (!user) return null;
  const { data, error } = await sb.rpc("rpc_ships_left_today");
  if (error) {
    console.error("getShipsLeftToday", error.message);
    return null;
  }
  return typeof data === "number" ? data : null;
}

export async function getPendingShips() {
  const { sb } = await getSession();
  const { data } = await sb
    .from("ships")
    .select("id, title, description, repo_url, demo_url, created_at, profiles!ships_user_id_fkey(username), clubs(name)")
    .eq("status", "pending")
    .order("created_at");
  return (data ?? []).map((s) => ({
    id: s.id as string,
    title: s.title as string,
    description: s.description as string | null,
    repo_url: s.repo_url as string,
    demo_url: s.demo_url as string | null,
    created_at: s.created_at as string,
    author: (s.profiles as unknown as { username: string } | null)?.username ?? "kāds",
    club: (s.clubs as unknown as { name: string } | null)?.name ?? null,
  }));
}

// Paša jaunākais apstiprinātais projekts šajā grupā pēdējās 14 dienās. Vaibiņš "mirklis" to apsveic projektu kanālā.
const APPROVED_NOTICE_DAYS = 14;
export async function getMyLatestApprovedShip(clubId: string): Promise<{ id: string; title: string } | null> {
  const { sb, user } = await getSession();
  if (!user) return null;
  const since = new Date(Date.now() - APPROVED_NOTICE_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { data, error } = await sb
    .from("ships")
    .select("id, title")
    .eq("user_id", user.id)
    .eq("club_id", clubId)
    .eq("status", "approved")
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) console.error("getMyLatestApprovedShip", error.message);
  return data ?? null;
}

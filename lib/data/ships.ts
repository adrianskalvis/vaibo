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
  let own = sb
    .from("ships")
    .select("id, title, description, repo_url, demo_url, created_at, status, clubs(slug, name, color), profiles!ships_user_id_fkey(username)")
    .eq("user_id", user.id)
    .neq("status", "approved");
  if (opts.clubSlug) own = own.eq("clubs.slug", opts.clubSlug);
  const { data: mine } = await own;
  const pending = (mine ?? [])
    .filter((s) => !opts.clubSlug || s.clubs)
    .map((s) => {
      const c = s.clubs as unknown as { slug: string; name: string; color: ClubColor } | null;
      const p = s.profiles as unknown as { username: string } | null;
      return {
        id: s.id,
        title: s.title,
        description: s.description,
        repo_url: s.repo_url,
        demo_url: s.demo_url,
        author: p?.username ?? "tu",
        club_slug: c?.slug ?? null,
        club_name: c?.name ?? null,
        club_color: c?.color ?? null,
        created_at: s.created_at,
        status: s.status as ShipView["status"],
      };
    });
  return [...pending, ...approved];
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

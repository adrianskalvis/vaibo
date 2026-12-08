import "server-only";
import { getSession } from "@/lib/data/me";

export interface FriendPerson {
  id: string;
  username: string;
  avatar_url: string | null;
}

export type Relation = "none" | "pending_out" | "pending_in" | "friends" | "blocked";

interface FriendshipRow {
  requester_id: string;
  addressee_id: string;
  status: "pending" | "accepted";
}

const PERSON = "id, username, avatar_url";

// `.or()` ievieto ID filtra tekstā. Tikai uuid formāts, lai tur nevar nonākt PostgREST filtra daļa.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function people(ids: string[]): Promise<FriendPerson[]> {
  if (!ids.length) return [];
  const { sb } = await getSession();
  const { data, error } = await sb.from("profiles").select(PERSON).in("id", ids);
  if (error) console.error("friends.people", error.message);
  return ((data ?? []) as FriendPerson[]).sort((a, b) => a.username.localeCompare(b.username));
}

async function rowsOf(userId: string): Promise<FriendshipRow[]> {
  if (!UUID.test(userId)) return [];
  const { sb } = await getSession();
  const { data, error } = await sb
    .from("friendships")
    .select("requester_id, addressee_id, status")
    .or(`requester_id.eq.${userId},addressee_id.eq.${userId}`);
  if (error) console.error("friends.rowsOf", error.message);
  return (data ?? []) as FriendshipRow[];
}

const other = (row: FriendshipRow, userId: string) => (row.requester_id === userId ? row.addressee_id : row.requester_id);

export interface MyFriends {
  friends: FriendPerson[];
  incoming: FriendPerson[];
  outgoing: FriendPerson[];
  blocked: FriendPerson[];
}

// Lapa /draugi: draugi, ienākošie un izejošie pieprasījumi, bloķētie.
export async function getMyFriends(): Promise<MyFriends> {
  const { sb, user } = await getSession();
  if (!user) return { friends: [], incoming: [], outgoing: [], blocked: [] };
  const [rows, blocks] = await Promise.all([
    rowsOf(user.id),
    sb.from("user_blocks").select("blocked_id").eq("blocker_id", user.id),
  ]);
  if (blocks.error) console.error("getMyFriends blocks", blocks.error.message);
  const accepted = rows.filter((r) => r.status === "accepted").map((r) => other(r, user.id));
  const incoming = rows.filter((r) => r.status === "pending" && r.addressee_id === user.id).map((r) => r.requester_id);
  const outgoing = rows.filter((r) => r.status === "pending" && r.requester_id === user.id).map((r) => r.addressee_id);
  const blockedIds = (blocks.data ?? []).map((b) => b.blocked_id as string);
  const [f, i, o, b] = await Promise.all([people(accepted), people(incoming), people(outgoing), people(blockedIds)]);
  return { friends: f, incoming: i, outgoing: o, blocked: b };
}

// Profila draugi: RLS rāda tikai apstiprinātās draudzības, ja profila īpašnieks tevi nav bloķējis.
export async function getFriendsOf(userId: string): Promise<FriendPerson[]> {
  const rows = await rowsOf(userId);
  return people(rows.filter((r) => r.status === "accepted").map((r) => other(r, userId)));
}

// Manas attiecības ar vienu profilu pogām profila lapā.
export async function getRelation(targetId: string): Promise<Relation> {
  const { sb, user } = await getSession();
  if (!user || user.id === targetId || !UUID.test(targetId)) return "none";
  const [blocked, row] = await Promise.all([
    sb.from("user_blocks").select("blocked_id").eq("blocker_id", user.id).eq("blocked_id", targetId).maybeSingle(),
    sb
      .from("friendships")
      .select("requester_id, addressee_id, status")
      .or(`and(requester_id.eq.${user.id},addressee_id.eq.${targetId}),and(requester_id.eq.${targetId},addressee_id.eq.${user.id})`)
      .maybeSingle(),
  ]);
  if (blocked.error) console.error("getRelation blocks", blocked.error.message);
  if (row.error) console.error("getRelation friendships", row.error.message);
  if (blocked.data) return "blocked";
  const r = row.data as FriendshipRow | null;
  if (!r) return "none";
  if (r.status === "accepted") return "friends";
  return r.requester_id === user.id ? "pending_out" : "pending_in";
}

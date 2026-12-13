import "server-only";
import { getSession } from "@/lib/data/me";
import type { SavedKind } from "@/lib/messages/menu";

// "Saglabātās" (punkts 26). RLS read_saved dod tikai savas rindas. Saistītās ziņas un tēmas RLS atdod
// tikai tad, ja tās vēl drīkst lasīt; citādi ieraksts ir "vairs nav pieejams".
export interface SavedEntry {
  kind: SavedKind;
  id: string;
  savedAt: string;
  available: boolean;
  author: string | null;
  createdAt: string | null;
  text: string | null;
  title: string | null;
  place: string | null;
  href: string | null;
}

type Club = { slug: string; name: string } | null;
type MessageJoin = {
  id: string;
  body: string | null;
  forwarded_from: string | null;
  gif_id: string | null;
  attachment_id: string | null;
  sticker_id: string | null;
  created_at: string;
  deleted_at: string | null;
  profiles: { username: string } | null;
  channels: { name: string; clubs: Club } | null;
} | null;
type PostJoin = { id: string; title: string; body: string; created_at: string; profiles: { username: string } | null; clubs: Club } | null;
type CommentJoin = { id: string; body: string; post_id: string; created_at: string; profiles: { username: string } | null; posts: { title: string; clubs: Club } | null } | null;
type Row = { message_id: string | null; post_id: string | null; comment_id: string | null; created_at: string; messages: MessageJoin; posts: PostJoin; comments: CommentJoin };

const SELECT = `message_id, post_id, comment_id, created_at,
  messages(id, body, forwarded_from, gif_id, attachment_id, sticker_id, created_at, deleted_at, profiles(username), channels(name, clubs(slug, name))),
  posts(id, title, body, created_at, profiles!posts_author_id_fkey(username), clubs(slug, name)),
  comments(id, body, post_id, created_at, profiles!comments_author_id_fkey(username), posts(title, clubs(slug, name)))`;

function messageText(m: NonNullable<MessageJoin>): string {
  if (m.body) return m.body;
  if (m.forwarded_from) return "Pārsūtīta ziņa";
  if (m.gif_id) return "GIF";
  if (m.attachment_id) return "Fails";
  return "Uzlīme";
}

function toEntry(r: Row): SavedEntry {
  const base = { savedAt: r.created_at, available: false, author: null, createdAt: null, text: null, title: null, place: null, href: null };
  if (r.message_id) {
    const m = r.messages;
    const club = m?.channels?.clubs;
    if (!m || m.deleted_at || !club) return { ...base, kind: "message", id: r.message_id };
    return {
      ...base,
      kind: "message",
      id: m.id,
      available: true,
      author: m.profiles?.username ?? null,
      createdAt: m.created_at,
      text: messageText(m),
      place: `${club.name}, #${m.channels?.name ?? "čats"}`,
      href: `/g/${club.slug}/cats?z=${m.id}`,
    };
  }
  if (r.post_id) {
    const p = r.posts;
    if (!p?.clubs) return { ...base, kind: "post", id: r.post_id };
    return { ...base, kind: "post", id: p.id, available: true, author: p.profiles?.username ?? null, createdAt: p.created_at, text: p.body, title: p.title, place: `${p.clubs.name}, forums`, href: `/g/${p.clubs.slug}/forums/${p.id}` };
  }
  const c = r.comments;
  const club = c?.posts?.clubs;
  if (!c || !club) return { ...base, kind: "comment", id: r.comment_id ?? "" };
  return {
    ...base,
    kind: "comment",
    id: c.id,
    available: true,
    author: c.profiles?.username ?? null,
    createdAt: c.created_at,
    text: c.body,
    title: c.posts?.title ?? null,
    place: `${club.name}, forums`,
    href: `/g/${club.slug}/forums/${c.post_id}#atbilde-${c.id}`,
  };
}

export async function getSavedItems(): Promise<SavedEntry[]> {
  const { sb, user } = await getSession();
  if (!user) return [];
  const { data, error } = await sb.from("saved_items").select(SELECT).eq("user_id", user.id).order("created_at", { ascending: false }).limit(500);
  if (error) {
    console.error("getSavedItems", error.message);
    return [];
  }
  return ((data ?? []) as unknown as Row[]).map(toEntry);
}

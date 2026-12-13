import "server-only";
import { getSession } from "@/lib/data/me";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReactionCount } from "@/components/emoji/EmojiReactions";
import { gifsById } from "@/lib/giphy";
import { attachmentsById } from "@/lib/files/attachment";

export type ForumSort = "aktivas" | "jaunas" | "balsis";

export interface TopicRow {
  id: string;
  club_id: string;
  title: string;
  body: string;
  tags: string[];
  score: number;
  author: string;
  author_id: string | null;
  reply_count: number;
  created_at: string;
  last_activity: string;
  my_vote: number;
}

interface CommentShape {
  created_at: string;
  deleted_at: string | null;
}

// Globālais administrators caur RLS redz arī izdzēstās tēmas un atbildes (v18, ziņojumiem).
// Forumā tās nerāda nevienam, tāpēc katrs ienākuša lietotāja vaicājums filtrē deleted_at.

// Tēmas grupā. Viesis lasa caur skatu public_posts, ienācis caur RLS.
// posts un profiles saista divi ceļi: posts.author_id un tabula votes. Bez nosaukta ceļa PostgREST atbild 300 (PGRST201).
export async function getTopics(clubId: string, sort: ForumSort, tag?: string): Promise<TopicRow[]> {
  const { sb, user } = await getSession();
  let rows: TopicRow[] = [];

  if (user) {
    let q = sb
      .from("posts")
      .select("id, club_id, title, body, tags, score, created_at, author_id, profiles!posts_author_id_fkey(username), comments(created_at, deleted_at)")
      .eq("club_id", clubId)
      .is("deleted_at", null)
      .limit(80);
    if (tag) q = q.contains("tags", [tag]);
    const { data, error } = await q.order("created_at", { ascending: false });
    if (error) console.error("getTopics", error.message);
    rows = (data ?? []).map((p) => {
      const comments = ((p.comments as unknown as CommentShape[]) ?? []).filter((c) => !c.deleted_at);
      const last = comments.reduce((acc, c) => (c.created_at > acc ? c.created_at : acc), p.created_at);
      return {
        id: p.id,
        club_id: p.club_id,
        title: p.title,
        body: p.body,
        tags: p.tags ?? [],
        score: p.score,
        author: (p.profiles as unknown as { username: string } | null)?.username ?? "kāds",
        author_id: p.author_id,
        reply_count: comments.length,
        created_at: p.created_at,
        last_activity: last,
        my_vote: 0,
      };
    });
    if (rows.length) {
      const { data: votes } = await sb.from("votes").select("post_id, value").eq("user_id", user.id).in("post_id", rows.map((r) => r.id));
      const mine = new Map((votes ?? []).map((v) => [v.post_id as string, v.value as number]));
      rows = rows.map((r) => ({ ...r, my_vote: mine.get(r.id) ?? 0 }));
    }
  } else {
    let q = sb.from("public_posts").select("id, club_id, title, body, tags, score, author, reply_count, created_at").eq("club_id", clubId).limit(80);
    if (tag) q = q.contains("tags", [tag]);
    const { data, error } = await q.order("created_at", { ascending: false });
    if (error) console.error("getTopics guest", error.message);
    rows = (data ?? []).map((p) => ({ ...p, tags: p.tags ?? [], author_id: null, last_activity: p.created_at, my_vote: 0 }));
  }

  const sorters: Record<ForumSort, (a: TopicRow, b: TopicRow) => number> = {
    aktivas: (a, b) => b.last_activity.localeCompare(a.last_activity),
    jaunas: (a, b) => b.created_at.localeCompare(a.created_at),
    balsis: (a, b) => b.score - a.score || b.created_at.localeCompare(a.created_at),
  };
  return [...rows].sort(sorters[sort]);
}

export interface CommentRow {
  id: string;
  parent_id: string | null;
  author: string;
  author_id: string | null;
  avatar_url: string | null;
  body: string;
  gif_id: string | null;
  attachment_id: string | null;
  created_at: string;
  edited_at?: string | null;
}

export interface TopicReactions {
  post: ReactionCount[];
  comments: Record<string, ReactionCount[]>;
}

type ReactionRow = { post_id: string | null; comment_id: string | null; emoji: string; n: number; mine: boolean };

function groupReactions(rows: ReactionRow[]): TopicReactions {
  const out: TopicReactions = { post: [], comments: {} };
  for (const r of rows) {
    const count = { emoji: r.emoji, n: r.n, mine: r.mine };
    if (r.post_id) out.post = [...out.post, count];
    else if (r.comment_id) out.comments = { ...out.comments, [r.comment_id]: [...(out.comments[r.comment_id] ?? []), count] };
  }
  return out;
}

// Emoji reakcijas tēmai un tās atbildēm. Ienācis lasa tabulu caur RLS, viesis skaitus no skata public_emoji_reactions.
async function getTopicReactions(sb: SupabaseClient, postId: string, commentIds: string[], userId?: string): Promise<TopicReactions> {
  // Divi vaicājumi pa mērķa veidu. Viens `.or()` ar 200 atbilžu ID pārsniegtu URL garumu.
  const table = userId ? "emoji_reactions" : "public_emoji_reactions";
  const columns = userId ? "post_id, comment_id, emoji, user_id" : "post_id, comment_id, emoji, n";
  // Stabila secība: pirmā pievienotā emoji pirmā. Viesa skatā laika nav, tur pēc emoji.
  const order = userId ? "created_at" : "emoji";
  const [onPost, onComments] = await Promise.all([
    sb.from(table).select(columns).eq("post_id", postId).order(order),
    commentIds.length ? sb.from(table).select(columns).in("comment_id", commentIds).order(order) : Promise.resolve({ data: [], error: null }),
  ]);
  const error = onPost.error ?? onComments.error;
  if (error) console.error("getTopicReactions", error.message);
  const rows = [...(onPost.data ?? []), ...(onComments.data ?? [])] as unknown as Array<{
    post_id: string | null;
    comment_id: string | null;
    emoji: string;
    user_id?: string;
    n?: number;
  }>;
  if (!userId) return groupReactions(rows.map((r) => ({ post_id: r.post_id, comment_id: r.comment_id, emoji: r.emoji, n: r.n ?? 0, mine: false })));

  const byKey = new Map<string, ReactionRow>();
  for (const r of rows) {
    const key = `${r.post_id ?? r.comment_id}|${r.emoji}`;
    const prev = byKey.get(key) ?? { post_id: r.post_id, comment_id: r.comment_id, emoji: r.emoji, n: 0, mine: false };
    byKey.set(key, { ...prev, n: prev.n + 1, mine: prev.mine || r.user_id === userId });
  }
  return groupReactions([...byKey.values()]);
}

export async function getTopic(postId: string) {
  const { sb, user } = await getSession();
  if (user) {
    const { data: post } = await sb
      .from("posts")
      .select("id, club_id, title, body, tags, score, gif_id, attachment_id, created_at, edited_at, author_id, profiles!posts_author_id_fkey(username, avatar_url)")
      .eq("id", postId)
      .is("deleted_at", null)
      .maybeSingle();
    if (!post) return null;
    const [{ data: comments }, { data: vote }] = await Promise.all([
      sb.from("comments").select("id, parent_id, body, gif_id, attachment_id, created_at, edited_at, author_id, profiles!comments_author_id_fkey(username, avatar_url)").eq("post_id", postId).is("deleted_at", null).order("created_at"),
      sb.from("votes").select("value").eq("post_id", postId).eq("user_id", user.id).maybeSingle(),
    ]);
    const author = post.profiles as unknown as { username: string; avatar_url: string | null } | null;
    const commentIds = (comments ?? []).map((c) => c.id);
    const [reactions, gifs, attachments, { data: savedRows }] = await Promise.all([
      getTopicReactions(sb, post.id, commentIds, user.id),
      gifsById(sb, [post.gif_id, ...(comments ?? []).map((c) => c.gif_id)]),
      attachmentsById(sb, [post.attachment_id, ...(comments ?? []).map((c) => c.attachment_id)]),
      // Saglabātās: tikai savas (RLS read_saved). Tēma vai kāda no tās atbildēm.
      sb
        .from("saved_items")
        .select("post_id, comment_id")
        .eq("user_id", user.id)
        .or(commentIds.length ? `post_id.eq.${post.id},comment_id.in.(${commentIds.join(",")})` : `post_id.eq.${post.id}`),
    ]);
    return {
      saved: (savedRows ?? []).map((r) => (r.post_id ?? r.comment_id) as string),
      reactions,
      gifs,
      attachments,
      post: { ...post, author: author?.username ?? "kāds", avatar_url: author?.avatar_url ?? null, my_vote: (vote?.value as number) ?? 0 },
      comments: (comments ?? []).map((c) => {
        const a = c.profiles as unknown as { username: string; avatar_url: string | null } | null;
        return { id: c.id, parent_id: c.parent_id, body: c.body, gif_id: c.gif_id, attachment_id: c.attachment_id, created_at: c.created_at, edited_at: c.edited_at, author_id: c.author_id, author: a?.username ?? "kāds", avatar_url: a?.avatar_url ?? null };
      }) as CommentRow[],
    };
  }
  const { data: post } = await sb.from("public_posts").select("id, club_id, title, body, tags, score, author, gif_id, attachment_id, created_at").eq("id", postId).maybeSingle();
  if (!post) return null;
  const { data: comments } = await sb.from("public_comments").select("id, parent_id, author, body, gif_id, attachment_id, created_at").eq("post_id", postId).order("created_at");
  const [reactions, gifs, attachments] = await Promise.all([
    getTopicReactions(sb, post.id, (comments ?? []).map((c) => c.id)),
    gifsById(sb, [post.gif_id, ...(comments ?? []).map((c) => c.gif_id)]),
    attachmentsById(sb, [post.attachment_id, ...(comments ?? []).map((c) => c.attachment_id)]),
  ]);
  return {
    saved: [] as string[],
    reactions,
    gifs,
    attachments,
    post: { ...post, author_id: null, avatar_url: null, my_vote: 0, edited_at: null as string | null },
    comments: (comments ?? []).map((c) => ({ ...c, author_id: null, avatar_url: null })) as CommentRow[],
  };
}

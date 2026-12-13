import "server-only";
import { cache } from "react";
import { getMainClubSlug } from "@/lib/data/clubs";
import { getMe, getSession } from "@/lib/data/me";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReactionCount } from "@/components/emoji/EmojiReactions";
import { gifsById } from "@/lib/giphy";
import { attachmentsById } from "@/lib/files/attachment";
import type { ForumFilter } from "@/lib/forum-filter";
import type { ClubColor } from "@/lib/types";

export interface ClubTag {
  slug: string;
  name: string;
  color: ClubColor;
}

export interface TopicRow {
  id: string;
  title: string;
  body: string;
  tags: string[];
  club_tags: ClubTag[];
  score: number;
  author: string;
  reply_count: number;
  created_at: string;
  my_vote: number;
}

const FEED_LIMIT = 60;
const TOPIC_COLUMNS = "id, title, body, tags, club_tags, score, author, reply_count, created_at";

// Galvenais forums ir publisks (punkts 29, migrācija v28), tāpēc viesis un ienācis lasa vienu skatu public_posts.
// Skats nerāda izdzēstās tēmas. Ienācis papildus saņem savas balsis.
export async function getForumFeed(filter: ForumFilter): Promise<TopicRow[]> {
  const { sb, user } = await getSession();
  let q = sb.from("public_posts").select(TOPIC_COLUMNS).limit(FEED_LIMIT);
  // Vairākas birkas: tēmai jābūt visām izvēlētajām (contains ir "satur visas").
  if (filter.tags.length) q = q.contains("tags", filter.tags);
  if (filter.groups.length) q = q.contains("club_tag_slugs", filter.groups);
  if (filter.sort === "neatbildetas") q = q.eq("reply_count", 0);
  if (filter.sort === "popularakas") q = q.order("score", { ascending: false });
  const { data, error } = await q.order("created_at", { ascending: false });
  if (error) console.error("getForumFeed", error.message);
  const rows = ((data ?? []) as unknown as Array<Omit<TopicRow, "my_vote">>).map((p) => ({
    ...p,
    tags: p.tags ?? [],
    club_tags: p.club_tags ?? [],
    my_vote: 0,
  }));
  if (!user || rows.length === 0) return rows;
  const { data: votes } = await sb.from("votes").select("post_id, value").eq("user_id", user.id).in("post_id", rows.map((r) => r.id));
  const mine = new Map((votes ?? []).map((v) => [v.post_id as string, v.value as number]));
  return rows.map((r) => ({ ...r, my_vote: mine.get(r.id) ?? 0 }));
}

export interface GroupTagStat extends ClubTag {
  club_slug: string;
  club_name: string;
  post_count: number;
}

export interface ForumSidebarData {
  popular: Array<Pick<TopicRow, "id" | "title" | "score" | "reply_count">>;
  groupTags: GroupTagStat[];
}

const POPULAR_DAYS = 30;
const DAY_MS = 24 * 3600 * 1000;

// Labā josla: 5 populārākās pēdējo 30 dienu tēmas un grupu birkas pēc tēmu skaita.
export async function getForumSidebar(): Promise<ForumSidebarData> {
  const { sb } = await getSession();
  const since = new Date(Date.now() - POPULAR_DAYS * DAY_MS).toISOString();
  const [popular, tags] = await Promise.all([
    sb.from("public_posts").select("id, title, score, reply_count").gte("created_at", since).order("score", { ascending: false }).order("reply_count", { ascending: false }).limit(5),
    sb.from("public_club_tags").select("slug, name, color, club_slug, club_name, post_count").order("post_count", { ascending: false }).order("slug").limit(40),
  ]);
  if (popular.error) console.error("getForumSidebar popular", popular.error.message);
  if (tags.error) console.error("getForumSidebar tags", tags.error.message);
  return { popular: popular.data ?? [], groupTags: (tags.data ?? []) as GroupTagStat[] };
}

export interface MyGroupTag extends ClubTag {
  id: string;
  club_name: string;
  is_private: boolean;
}

// Birkas, ko lietotājs drīkst pielikt savai tēmai: to grupu birkas, kurās viņš ir biedrs (rpc_set_post_club_tags pārbauda to pašu).
export async function getMyGroupTags(): Promise<MyGroupTag[]> {
  const { sb, user } = await getSession();
  if (!user) return [];
  const { data: memberships } = await sb.from("club_members").select("club_id").eq("user_id", user.id);
  const clubIds = (memberships ?? []).map((m) => m.club_id as string);
  if (clubIds.length === 0) return [];
  const { data, error } = await sb.from("club_tags").select("id, slug, name, clubs(name, color, visibility)").in("club_id", clubIds).order("slug");
  if (error) console.error("getMyGroupTags", error.message);
  return (data ?? []).map((t) => {
    const club = t.clubs as unknown as { name: string; color: ClubColor; visibility: string };
    return { id: t.id, slug: t.slug, name: t.name, color: club.color, club_name: club.name, is_private: club.visibility !== "public" };
  });
}

export interface AdminTagClub {
  id: string;
  name: string;
  tags: Array<{ id: string; slug: string; name: string }>;
}

type TagClubRow = { id: string; name: string; is_main: boolean; club_tags: AdminTagClub["tags"] | null };

const TAG_CLUB_COLUMNS = "id, name, is_main, club_tags(id, slug, name)";
// Globālā administratora sarakstā ne vairāk kā 50 grupu, lai saraksts pārlūkā nepieaug bez robežas.
const MAX_GLOBAL_TAG_CLUBS = 50;

// Grupas, kuru birkas lietotājs pārvalda (rpc_create_club_tag, rpc_delete_club_tag): savas grupas ar lomu admin,
// globālajam administratoram visas grupas, izņemot galveno.
export async function getAdminClubsForTags(): Promise<AdminTagClub[]> {
  const { sb, user } = await getSession();
  if (!user) return [];
  const isGlobal = Boolean((await getMe())?.profile.is_global_admin);
  let rows: TagClubRow[];
  if (isGlobal) {
    const { data, error } = await sb.from("clubs").select(TAG_CLUB_COLUMNS).eq("is_main", false).order("name").limit(MAX_GLOBAL_TAG_CLUBS);
    if (error) console.error("getAdminClubsForTags global", error.message);
    rows = (data ?? []) as unknown as TagClubRow[];
  } else {
    const { data, error } = await sb.from("club_members").select(`clubs(${TAG_CLUB_COLUMNS})`).eq("user_id", user.id).eq("role", "admin");
    if (error) console.error("getAdminClubsForTags", error.message);
    rows = (data ?? []).map((r) => r.clubs as unknown as TagClubRow | null).filter((c): c is TagClubRow => Boolean(c));
  }
  return rows
    .filter((c) => !c.is_main)
    .map((c) => ({ id: c.id, name: c.name, tags: [...(c.club_tags ?? [])].sort((a, b) => a.slug.localeCompare(b.slug)) }));
}

// Birku ID pēc sluga pogai "Ziņot" pie izvēlētā grupas filtra (punkts 30). RLS: read_club_tags.
export async function getClubTagIds(slugs: string[]): Promise<Map<string, string>> {
  if (slugs.length === 0) return new Map();
  const { sb, user } = await getSession();
  if (!user) return new Map();
  const { data, error } = await sb.from("club_tags").select("id, slug").in("slug", slugs);
  if (error) console.error("getClubTagIds", error.message);
  return new Map((data ?? []).map((t) => [t.slug as string, t.id as string]));
}

// Tēmas grupu birkas tēmas lapai (skats public_posts).
export async function getTopicClubTags(postId: string): Promise<ClubTag[]> {
  const { sb } = await getSession();
  const { data } = await sb.from("public_posts").select("club_tags").eq("id", postId).maybeSingle();
  return ((data?.club_tags as ClubTag[] | null) ?? []);
}

// Grupas pirmā birka. Ienācis lasa tabulu club_tags (RLS), viesis skatu public_club_tags.
export const getClubTagSlug = cache(async (clubId: string, clubSlug: string): Promise<string | null> => {
  const { sb, user } = await getSession();
  const { data } = user
    ? await sb.from("club_tags").select("slug").eq("club_id", clubId).order("created_at").limit(1).maybeSingle()
    : await sb.from("public_club_tags").select("slug").eq("club_slug", clubSlug).order("slug").limit(1).maybeSingle();
  return (data?.slug as string | undefined) ?? null;
});

// Grupas "forums" saite: galvenais forums ar šīs grupas birku. Galvenajai grupai tas ir tās pašas forums.
export async function getForumHref(club: { id: string; slug: string; is_main: boolean }): Promise<string | undefined> {
  if (club.is_main) return undefined;
  const [main, tag] = await Promise.all([getMainClubSlug(), getClubTagSlug(club.id, club.slug)]);
  const base = `/g/${main}/forums`;
  return tag ? `${base}?grupa=${encodeURIComponent(tag)}` : base;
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

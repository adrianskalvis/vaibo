import "server-only";
import { getSession } from "@/lib/data/me";
import { findLanguage } from "@/lib/compilo/languages";
import { parseSqlStatus, type SqlStatus } from "@/lib/compilo/sql-status";

// Vaibo Compilo koda gabali (BACKLOG 31). RLS: savus redz autors, kopīgotos (is_shared) redz jebkurš.

export type Snippet = {
  id: string;
  title: string;
  language: string;
  code: string;
  stdin: string;
  isShared: boolean;
  isMine: boolean;
  author: string | null;
};

export type SnippetListItem = { id: string; title: string; language: string; isShared: boolean; updatedAt: string };

export async function getSnippet(id: string): Promise<Snippet | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const { sb, user } = await getSession();
  const { data, error } = await sb
    .from("compilo_snippets")
    .select("id, title, language, code, stdin, is_shared, user_id")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("getSnippet", error.code, error.message);
    return null;
  }
  if (!data || !findLanguage(data.language)) return null;
  // Viesim profils nav lasāms (RLS), tāpēc autora segvārdu rāda tikai ienākušajiem.
  const author = user ? await authorName(sb, data.user_id) : null;
  return {
    id: data.id,
    title: data.title,
    language: data.language,
    code: data.code,
    stdin: data.stdin,
    isShared: data.is_shared,
    isMine: user?.id === data.user_id,
    author,
  };
}

async function authorName(sb: Awaited<ReturnType<typeof getSession>>["sb"], userId: string): Promise<string | null> {
  const { data } = await sb.from("profiles").select("username").eq("id", userId).maybeSingle();
  return data?.username ?? null;
}

export async function getMySnippets(): Promise<SnippetListItem[]> {
  const { sb, user } = await getSession();
  if (!user) return [];
  const { data, error } = await sb
    .from("compilo_snippets")
    .select("id, title, language, is_shared, updated_at")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(200);
  if (error) {
    console.error("getMySnippets", error.code, error.message);
    return [];
  }
  return (data ?? []).map((r) => ({ id: r.id, title: r.title, language: r.language, isShared: r.is_shared, updatedAt: r.updated_at }));
}

// Compilo SQL klasē (BACKLOG 32, migrācija v39). Skolēns ir klases biedrs, kas nav skolotājs.
export async function isClassStudent(): Promise<boolean> {
  const { sb, user } = await getSession();
  if (!user) return false;
  const { count, error } = await sb
    .from("club_members")
    .select("club_id, clubs!inner(kind)", { count: "exact", head: true })
    .eq("user_id", user.id)
    .neq("role", "admin")
    .eq("clubs.kind", "class");
  if (error) {
    console.error("isClassStudent", error.code, error.message);
    return false;
  }
  return (count ?? 0) > 0;
}

export type StudentSql = {
  userId: string;
  username: string;
  displayName: string | null;
  avatarUrl: string | null;
  status: SqlStatus;
  updatedAt: string | null;
};

// Tikai klases skolotājiem un globālajiem administratoriem. Citiem datubāze atbild ar 42501, tad null.
export async function getClassSqlStatus(clubId: string): Promise<StudentSql[] | null> {
  const { sb } = await getSession();
  const { data, error } = await sb.rpc("rpc_class_sql_status", { p_club: clubId });
  if (error) {
    if (error.code !== "42501") console.error("getClassSqlStatus", error.code, error.message);
    return null;
  }
  type Row = { user_id: string; username: string; display_name: string | null; avatar_url: string | null; tables: unknown; queries: unknown; updated_at: string | null };
  return ((data ?? []) as Row[]).map((r) => ({
    userId: r.user_id,
    username: r.username,
    displayName: r.display_name,
    avatarUrl: r.avatar_url,
    status: parseSqlStatus(r.tables, r.queries),
    updatedAt: r.updated_at,
  }));
}

import "server-only";
import { getSession } from "@/lib/data/me";
import { findLanguage } from "@/lib/compilo/languages";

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

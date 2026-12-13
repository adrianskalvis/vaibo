import "server-only";
import { getSession } from "@/lib/data/me";
import type { ClubColor } from "@/lib/types";

// Visus vaicājumus aizsargā RLS (is_global_admin). Lapa papildus pārbauda lomu.

export interface ReportRow {
  id: string;
  target_type: "post" | "comment" | "profile" | "ship" | "message" | "assignment" | "submission" | "club_tag" | "compilo_snippet";
  target_id: string;
  reason: string;
  created_at: string;
  reporter: string;
  preview: string;
  href: string | null;
  // Mērķis jau izdzēsts (autors, kapteinis vai cits ziņojums). Saturs paliek administratoram (v18).
  deleted: boolean;
}

interface Resolved {
  preview: string;
  href: string | null;
  deleted?: boolean;
}

type Resolver = (ids: string[]) => Promise<Map<string, Resolved>>;

async function resolvers(): Promise<Record<ReportRow["target_type"], Resolver>> {
  const { sb } = await getSession();
  const map = <T,>(rows: T[] | null, key: (r: T) => string, val: (r: T) => Resolved) =>
    new Map((rows ?? []).map((r) => [key(r), val(r)]));
  type ClubRef = { slug: string } | null;
  return {
    // Grupas birka forumā (punkts 30, migrācija v30). Noņem vai pārdēvē birku grupas iestatījumos.
    club_tag: async (ids) => {
      const { data } = await sb.from("club_tags").select("id, slug, name, clubs(slug)").in("id", ids);
      return map(data, (r) => r.id, (r) => ({
        preview: `#${r.slug}: ${r.name}`,
        href: (r.clubs as unknown as ClubRef)?.slug ? `/g/${(r.clubs as unknown as ClubRef)!.slug}/iestatijumi` : null,
      }));
    },
    // Kopīgots Compilo koda gabals (punkts 31, migrācija v31). Saite atver kodu, bet nepalaiž to.
    compilo_snippet: async (ids) => {
      const { data } = await sb.from("compilo_snippets").select("id, title, language, is_shared").in("id", ids);
      return map(data, (r) => r.id, (r) => ({
        preview: `${r.title} (${r.language})`,
        href: r.is_shared ? `/compilo?k=${r.id}` : null,
      }));
    },
    post: async (ids) => {
      const { data } = await sb.from("posts").select("id, title, deleted_at, clubs(slug)").in("id", ids);
      return map(data, (r) => r.id, (r) => ({
        preview: r.title,
        href: r.deleted_at ? null : `/g/${(r.clubs as unknown as ClubRef)?.slug}/forums/${r.id}`,
        deleted: Boolean(r.deleted_at),
      }));
    },
    comment: async (ids) => {
      const { data } = await sb.from("comments").select("id, body, post_id, deleted_at, posts(clubs(slug))").in("id", ids);
      return map(data, (r) => r.id, (r) => {
        const slug = (r.posts as unknown as { clubs: ClubRef } | null)?.clubs?.slug;
        return { preview: r.body || "(GIF vai fails)", href: slug && !r.deleted_at ? `/g/${slug}/forums/${r.post_id}` : null, deleted: Boolean(r.deleted_at) };
      });
    },
    message: async (ids) => {
      const { data } = await sb.from("messages").select("id, body, deleted_at, channels(slug, clubs(slug))").in("id", ids);
      // Izdzēstas ziņas teksts ir tikai moderation_archive (v18b), to lasa tikai globālais administrators.
      const deletedIds = (data ?? []).filter((r) => r.deleted_at).map((r) => r.id);
      const { data: archived } = deletedIds.length
        ? await sb.from("moderation_archive").select("target_id, body").eq("target_type", "message").in("target_id", deletedIds)
        : { data: [] };
      const archivedBody = new Map((archived ?? []).map((a) => [a.target_id as string, a.body as string | null]));
      return map(data, (r) => r.id, (r) => {
        const body = r.body ?? archivedBody.get(r.id) ?? null;
        const ch = r.channels as unknown as { slug: string; clubs: ClubRef } | null;
        return { preview: body ?? "(uzlīme, GIF vai fails)", href: ch?.clubs ? `/g/${ch.clubs.slug}/${ch.slug}` : null, deleted: Boolean(r.deleted_at) };
      });
    },
    profile: async (ids) => {
      const { data } = await sb.from("profiles").select("id, username").in("id", ids);
      return map(data, (r) => r.id, (r) => ({ preview: r.username, href: `/u/${r.username}` }));
    },
    ship: async (ids) => {
      const { data } = await sb.from("ships").select("id, title, repo_url").in("id", ids);
      return map(data, (r) => r.id, (r) => ({ preview: r.title, href: r.repo_url }));
    },
    // Klases uzdevums (migrācija v22). Globālais administrators lasa arī privātu klasi.
    assignment: async (ids) => {
      const { data } = await sb.from("assignments").select("id, title, deleted_at, clubs(slug)").in("id", ids);
      return map(data, (r) => r.id, (r) => ({
        preview: r.title,
        href: r.deleted_at ? null : `/g/${(r.clubs as unknown as ClubRef)?.slug}/uzdevumi?u=${r.id}`,
        deleted: Boolean(r.deleted_at),
      }));
    },
    // Iesniegums un skolotāja komentārs (migrācija v22b). Iesniegumu nedzēš, tikai aizver ziņojumu.
    submission: async (ids) => {
      const { data } = await sb
        .from("assignment_submissions")
        .select("id, body, feedback, assignment_id, assignments(clubs(slug))")
        .in("id", ids);
      return map(data, (r) => r.id, (r) => {
        const slug = (r.assignments as unknown as { clubs: ClubRef } | null)?.clubs?.slug;
        const text = [r.body && `Skolēns: ${r.body}`, r.feedback && `Skolotājs: ${r.feedback}`].filter(Boolean).join(" · ");
        return { preview: text || "(bez teksta)", href: slug ? `/g/${slug}/uzdevumi?u=${r.assignment_id}` : null };
      });
    },
  };
}

export async function getOpenReports(): Promise<ReportRow[]> {
  const { sb } = await getSession();
  const { data, error } = await sb
    .from("reports")
    .select("id, target_type, target_id, reason, created_at, profiles!reports_reporter_id_fkey(username)")
    .eq("status", "open")
    .order("created_at")
    .limit(50);
  if (error) console.error("getOpenReports", error.message);
  const rows = data ?? [];
  const byType = Object.groupBy(rows, (r) => r.target_type as ReportRow["target_type"]);
  const r = await resolvers();
  const resolved = new Map<string, Resolved>();
  await Promise.all(
    Object.entries(byType).map(async ([type, list]) => {
      // Jauns ziņojuma veids bez rindas šeit nedrīkst nogāzt visu /admin lapu.
      const resolve = r[type as ReportRow["target_type"]] as Resolver | undefined;
      if (!resolve) return console.error("getOpenReports: nav rindas veidam", type);
      const found = await resolve((list ?? []).map((x) => x.target_id));
      found.forEach((v, k) => resolved.set(k, v));
    }),
  );
  return rows.map((row) => ({
    id: row.id,
    target_type: row.target_type as ReportRow["target_type"],
    target_id: row.target_id,
    reason: row.reason,
    created_at: row.created_at,
    reporter: (row.profiles as unknown as { username: string } | null)?.username ?? "kāds",
    preview: resolved.get(row.target_id)?.preview ?? "(izdzēsts)",
    href: resolved.get(row.target_id)?.href ?? null,
    deleted: resolved.get(row.target_id)?.deleted ?? !resolved.has(row.target_id),
  }));
}

export interface CaptainClub {
  id: string;
  name: string;
  slug: string;
  color: ClubColor;
  is_main: boolean;
  admins: Array<{ id: string; username: string }>;
}

export async function getCaptains(): Promise<CaptainClub[]> {
  const { sb } = await getSession();
  const [{ data: clubs }, { data: admins }] = await Promise.all([
    sb.from("clubs").select("id, name, slug, color, is_main").order("is_main", { ascending: false }).order("name"),
    sb.from("club_members").select("club_id, user_id, profiles(username)").eq("role", "admin"),
  ]);
  return (clubs ?? []).map((c) => ({
    ...(c as Omit<CaptainClub, "admins">),
    admins: (admins ?? [])
      .filter((a) => a.club_id === c.id)
      .map((a) => ({ id: a.user_id as string, username: (a.profiles as unknown as { username: string } | null)?.username ?? "?" })),
  }));
}

export interface PaymentRow {
  id: string;
  amount_cents: number;
  currency: string;
  status: string;
  paid_at: string;
  username: string;
}

export async function getPayments(): Promise<PaymentRow[]> {
  const { sb } = await getSession();
  const { data } = await sb.from("payments").select("id, amount_cents, currency, status, paid_at, profiles(username)").order("paid_at", { ascending: false }).limit(20);
  return (data ?? []).map((p) => ({
    id: p.id,
    amount_cents: p.amount_cents,
    currency: p.currency,
    status: p.status,
    paid_at: p.paid_at,
    username: (p.profiles as unknown as { username: string } | null)?.username ?? "?",
  }));
}

export async function getLastBackup() {
  const { sb } = await getSession();
  const { data } = await sb.from("backup_runs").select("finished_at, ok, size_bytes, note").order("finished_at", { ascending: false }).limit(1).maybeSingle();
  return data as { finished_at: string; ok: boolean; size_bytes: number | null; note: string | null } | null;
}

export async function getDemoCount() {
  const { sb } = await getSession();
  const { count } = await sb.from("profiles").select("id", { count: "exact", head: true }).eq("is_demo", true);
  return count ?? 0;
}

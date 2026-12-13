// Galvenā foruma filtrs adresē: ?sort=...&birka=a&birka=b&grupa=c.
// Tīras funkcijas bez servera, tās lieto lapa, sānjosla un vienībtesti.
import { FORUM_TAGS, type ForumTag } from "@/lib/forum-tags";

export type ForumSort = "jaunakas" | "popularakas" | "neatbildetas";

export const FORUM_SORTS: ReadonlyArray<{ id: ForumSort; label: string }> = [
  { id: "jaunakas", label: "Jaunākās" },
  { id: "popularakas", label: "Populārākās" },
  { id: "neatbildetas", label: "Neatbildētās" },
];

export const DEFAULT_SORT: ForumSort = "jaunakas";
// Vienā filtrā ne vairāk kā 5 birkas un 5 grupas. Garāka adrese ir uzbrukums, ne lietotājs.
export const MAX_FILTER = 5;
const GROUP_TAG = /^[a-z0-9-]{2,30}$/;

export interface ForumFilter {
  sort: ForumSort;
  tags: ForumTag[];
  groups: string[];
}

type Param = string | string[] | undefined;

function list(value: Param): string[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function unique<T>(items: T[]): T[] {
  return [...new Set(items)];
}

// Nezināmas vērtības izmet klusi: veca saite ar ?sort=aktivas atver jaunākās.
export function parseForumFilter(sp: Record<string, Param>): ForumFilter {
  const sortValue = list(sp.sort)[0];
  const sort = FORUM_SORTS.find((s) => s.id === sortValue)?.id ?? DEFAULT_SORT;
  const tags = unique(list(sp.birka).filter((t): t is ForumTag => (FORUM_TAGS as readonly string[]).includes(t))).slice(0, MAX_FILTER);
  const groups = unique(list(sp.grupa).filter((g) => GROUP_TAG.test(g))).slice(0, MAX_FILTER);
  return { sort, tags, groups };
}

function toggle<T>(items: T[], item: T): T[] {
  return items.includes(item) ? items.filter((x) => x !== item) : [...items, item];
}

// Adrese ar mainītu filtru. Noklusētā kārtošana adresē netiek rakstīta.
export function forumHref(base: string, filter: ForumFilter): string {
  const params = new URLSearchParams();
  if (filter.sort !== DEFAULT_SORT) params.set("sort", filter.sort);
  for (const t of filter.tags) params.append("birka", t);
  for (const g of filter.groups) params.append("grupa", g);
  const qs = params.toString();
  return qs ? `${base}?${qs}` : base;
}

export function withSort(filter: ForumFilter, sort: ForumSort): ForumFilter {
  return { ...filter, sort };
}

export function withTagToggled(filter: ForumFilter, tag: ForumTag): ForumFilter {
  return { ...filter, tags: toggle(filter.tags, tag).slice(0, MAX_FILTER) };
}

export function withGroupToggled(filter: ForumFilter, group: string): ForumFilter {
  return { ...filter, groups: toggle(filter.groups, group).slice(0, MAX_FILTER) };
}

export function clearFilter(filter: ForumFilter): ForumFilter {
  return { sort: filter.sort, tags: [], groups: [] };
}

export function hasFilter(filter: ForumFilter): boolean {
  return filter.tags.length > 0 || filter.groups.length > 0;
}

import { z } from "zod";
import { safeText } from "@/lib/text-input";
import { CLUB_COLORS, type ClubColor } from "@/lib/types";

// Grupu joslas kārtība un mapes vienam lietotājam (BACKLOG punkts 8).
// Forma sakrīt ar datubāzes pārbaudi `vaibo_rail_layout_ok` (migrācija v17).
// Visas funkcijas atgriež jaunu izkārtojumu un nemaina doto.

export const FOLDER_NAME_MAX = 32;
export const FOLDER_CLUBS_MIN = 2;
export const DEFAULT_FOLDER_NAME = "Jaunā mape";

export interface RailClubItem {
  t: "club";
  id: string;
}

export interface RailFolder {
  t: "folder";
  id: string;
  name: string;
  color: ClubColor;
  open: boolean;
  clubs: string[];
}

export type RailItem = RailClubItem | RailFolder;

export interface RailLayout {
  v: 1;
  items: RailItem[];
}

export type DropTarget = { type: "before" | "after" | "into"; targetId: string };

const folderIdPattern = /^f_[a-z0-9]{4,20}$/;
// Datubāze pieņem tikai mazos burtus, tāpēc šeit tas pats, ne z.uuid().
const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
const LAYOUT_MAX_BYTES = 16384;

const layoutSchema = z.object({
  v: z.literal(1),
  items: z
    .array(
      z.discriminatedUnion("t", [
        z.object({ t: z.literal("club"), id: uuid }).strict(),
        z
          .object({
            t: z.literal("folder"),
            id: z.string().regex(folderIdPattern),
            name: safeText({ min: 1, max: FOLDER_NAME_MAX }),
            color: z.enum(CLUB_COLORS),
            open: z.boolean(),
            clubs: z.array(uuid).min(FOLDER_CLUBS_MIN).max(100),
          })
          .strict(),
      ]),
    )
    .max(200),
}).strict().superRefine((layout, ctx) => {
  // Tie paši noteikumi kā `vaibo_rail_layout_ok`: grupa un mape tikai vienu reizi, līdz 16 KB.
  const ids = layout.items.flatMap((i) => (i.t === "club" ? [i.id] : [i.id, ...i.clubs]));
  if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", message: "duplicate" });
  if (new TextEncoder().encode(JSON.stringify(layout)).length > LAYOUT_MAX_BYTES) ctx.addIssue({ code: "custom", message: "too large" });
});

export function parseLayout(raw: unknown): RailLayout | null {
  const parsed = layoutSchema.safeParse(raw);
  return parsed.success ? (parsed.data as RailLayout) : null;
}

export function newFolderId(random: () => number = Math.random): string {
  return `f_${Math.floor(random() * 36 ** 8).toString(36).padStart(8, "0")}`;
}

// Saskaņo saglabāto kārtību ar grupām, kurās lietotājs tagad ir.
// Pamestās grupas pazūd, jaunās nāk beigās, mape ar vienu grupu kļūst par parastu grupu.
export function normalize(saved: RailLayout | null, clubIds: string[]): RailLayout {
  const known = new Set(clubIds);
  const seen = new Set<string>();
  const take = (id: string) => {
    if (!known.has(id) || seen.has(id)) return false;
    seen.add(id);
    return true;
  };
  const items: RailItem[] = [];
  for (const item of saved?.items ?? []) {
    if (item.t === "club") {
      if (take(item.id)) items.push(item);
      continue;
    }
    items.push({ ...item, clubs: item.clubs.filter(take) });
  }
  for (const id of clubIds) if (take(id)) items.push({ t: "club", id });
  return { v: 1, items: collapseFolders(items) };
}

function collapseFolders(items: RailItem[]): RailItem[] {
  return items.flatMap((item): RailItem[] => {
    if (item.t === "club") return [item];
    if (item.clubs.length === 0) return [];
    if (item.clubs.length === 1) return [{ t: "club", id: item.clubs[0] }];
    return [item];
  });
}

export function clubOrder(layout: RailLayout): string[] {
  return layout.items.flatMap((item) => (item.t === "club" ? [item.id] : item.clubs));
}

export function findFolderOf(layout: RailLayout, clubId: string): RailFolder | null {
  return layout.items.find((i): i is RailFolder => i.t === "folder" && i.clubs.includes(clubId)) ?? null;
}

function findFolder(layout: RailLayout, id: string): RailFolder | null {
  return layout.items.find((i): i is RailFolder => i.t === "folder" && i.id === id) ?? null;
}

function without(layout: RailLayout, id: string): RailItem[] {
  return layout.items.flatMap((item): RailItem[] => {
    if (item.id === id) return [];
    if (item.t === "folder") return [{ ...item, clubs: item.clubs.filter((c) => c !== id) }];
    return [item];
  });
}

export interface MoveOptions {
  colorOf: (clubId: string) => ClubColor;
  makeId?: () => string;
}

// Pārvieto grupu vai mapi uz mērķi. "into" uz grupas izveido mapi, uz mapes pievieno tai.
// Mapi nevar ielikt mapē: tad tā nostājas pirms vai pēc mapes, kurā ir mērķis.
export function move(layout: RailLayout, draggedId: string, drop: DropTarget, options: MoveOptions): RailLayout {
  if (draggedId === drop.targetId) return layout;
  const folder = findFolder(layout, draggedId);
  if (!folder && !clubOrder(layout).includes(draggedId)) return layout;
  if (folder?.clubs.includes(drop.targetId)) return layout;

  const items = without(layout, draggedId);
  const placed = folder ? placeFolder(items, folder, drop, layout) : placeClub(items, draggedId, drop, options);
  return { v: 1, items: collapseFolders(placed) };
}

function placeFolder(items: RailItem[], folder: RailFolder, drop: DropTarget, before: RailLayout): RailItem[] {
  const host = findFolderOf(before, drop.targetId);
  const targetId = host ? host.id : drop.targetId;
  const index = items.findIndex((i) => i.id === targetId);
  if (index === -1) return [...items, folder];
  const at = drop.type === "before" ? index : index + 1;
  return [...items.slice(0, at), folder, ...items.slice(at)];
}

function placeClub(items: RailItem[], clubId: string, drop: DropTarget, { colorOf, makeId = newFolderId }: MoveOptions): RailItem[] {
  const club: RailClubItem = { t: "club", id: clubId };
  const topIndex = items.findIndex((i) => i.id === drop.targetId);
  if (topIndex !== -1) {
    const target = items[topIndex];
    if (drop.type === "into" && target.t === "folder") {
      return items.map((i) => (i === target ? { ...target, open: true, clubs: [...target.clubs, clubId] } : i));
    }
    if (drop.type === "into") {
      const created: RailFolder = {
        t: "folder",
        id: makeId(),
        name: DEFAULT_FOLDER_NAME,
        color: colorOf(target.id),
        open: true,
        clubs: [target.id, clubId],
      };
      return items.map((i) => (i === target ? created : i));
    }
    const at = drop.type === "before" ? topIndex : topIndex + 1;
    return [...items.slice(0, at), club, ...items.slice(at)];
  }
  // Mērķis ir grupa mapes iekšā: ieliek mapē blakus tai.
  return items.map((item) => {
    if (item.t !== "folder") return item;
    const index = item.clubs.indexOf(drop.targetId);
    if (index === -1) return item;
    const at = drop.type === "after" ? index + 1 : index;
    return { ...item, clubs: [...item.clubs.slice(0, at), clubId, ...item.clubs.slice(at)] };
  });
}

// Tastatūras ceļš: viens solis augšup vai lejup.
// Grupa mapē iet pa mapi, no malas iziet ārā. Augšējā līmenī lec pāri mapēm, tajās neieiet.
export function step(layout: RailLayout, id: string, delta: -1 | 1): RailLayout {
  const folder = findFolderOf(layout, id);
  if (folder) {
    const index = folder.clubs.indexOf(id);
    const next = index + delta;
    if (next < 0 || next >= folder.clubs.length) {
      return move(layout, id, { type: delta < 0 ? "before" : "after", targetId: folder.id }, { colorOf: () => folder.color });
    }
    const clubs = [...folder.clubs];
    [clubs[index], clubs[next]] = [clubs[next], clubs[index]];
    return { v: 1, items: layout.items.map((i) => (i.id === folder.id ? { ...folder, clubs } : i)) };
  }
  const index = layout.items.findIndex((i) => i.id === id);
  const next = index + delta;
  if (index === -1 || next < 0 || next >= layout.items.length) return layout;
  const items = [...layout.items];
  [items[index], items[next]] = [items[next], items[index]];
  return { v: 1, items };
}

export function updateFolder(
  layout: RailLayout,
  folderId: string,
  patch: Partial<Pick<RailFolder, "name" | "color" | "open">>,
): RailLayout {
  const name = patch.name?.trim().slice(0, FOLDER_NAME_MAX);
  return {
    v: 1,
    items: layout.items.map((i) =>
      i.t === "folder" && i.id === folderId ? { ...i, ...patch, name: name || i.name } : i,
    ),
  };
}

// Izjauc mapi: grupas paliek tajā pašā vietā bez mapes.
export function ungroup(layout: RailLayout, folderId: string): RailLayout {
  return {
    v: 1,
    items: layout.items.flatMap((i): RailItem[] =>
      i.t === "folder" && i.id === folderId ? i.clubs.map((id) => ({ t: "club" as const, id })) : [i],
    ),
  };
}

// Izņem grupu no mapes un noliek tūlīt aiz tās.
export function takeOut(layout: RailLayout, clubId: string): RailLayout {
  const folder = findFolderOf(layout, clubId);
  if (!folder) return layout;
  return move(layout, clubId, { type: "after", targetId: folder.id }, { colorOf: () => folder.color });
}

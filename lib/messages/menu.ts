// Ziņas izvēlnes kopīgie tipi un tīrās funkcijas (punkts 26). Bez React un Supabase, lai tās var testēt.

// Pārsūtīšana pa vienai ziņai iet caur ātruma limitu 10 ziņas 10 sekundēs (check_message_insert).
export const MAX_FORWARD = 10;
export const MAX_PINS = 50;

export type SavedKind = "message" | "post" | "comment";

export interface ForwardTarget {
  channelId: string;
  channelName: string;
  clubId: string;
  clubName: string;
  clubSlug: string;
  color: string;
  isPrivate: boolean;
}

export interface ForwardSource {
  clubId: string;
  isPrivate: boolean;
}

// Privātas grupas ziņa paliek tajā pašā grupā. To pašu pārbauda trigeris check_message_forward.
export function allowedTargets(targets: ForwardTarget[], source: ForwardSource): ForwardTarget[] {
  return source.isPrivate ? targets.filter((t) => t.clubId === source.clubId) : targets;
}

// Saite uz ziņu čatā. Čats to atrod pēc parametra "z" un iezīmē.
export function messageLink(origin: string, clubSlug: string, messageId: string): string {
  return `${origin}/g/${clubSlug}/cats?z=${messageId}`;
}

export function forumLink(origin: string, clubSlug: string, postId: string, commentId?: string): string {
  return `${origin}/g/${clubSlug}/forums/${postId}${commentId ? `#atbilde-${commentId}` : ""}`;
}

export interface CopyLine {
  author: string;
  createdAt: string;
  text: string | null;
}

const copyTime = new Intl.DateTimeFormat("lv-LV", { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Riga" });

// Vairāku ziņu kopēšana: "vārds (laiks): teksts" katrā rindā. Ziņa bez teksta kļūst par aprakstu.
export function copyText(lines: CopyLine[]): string {
  return lines.map((l) => `${l.author} (${copyTime.format(new Date(l.createdAt))}): ${l.text ?? "[bez teksta]"}`).join("\n");
}

// Atzīmēšana: ieslēdz vai izslēdz vienu ziņu, ne vairāk kā MAX_FORWARD. Atgriež jaunu sarakstu.
export function toggleSelection(selected: readonly string[], id: string): string[] {
  if (selected.includes(id)) return selected.filter((x) => x !== id);
  if (selected.length >= MAX_FORWARD) return [...selected];
  return [...selected, id];
}

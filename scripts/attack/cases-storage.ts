// Storage: spaiņu sarakstu nolasa ar servisa atslēgu, tad mēģina sarakstīt un lejupielādēt kā uzbrucējs un viesis.
import type { SupabaseClient } from "@supabase/supabase-js";
import { errorText, type Attempt, type Outcome } from "./check";
import type { Fixture } from "./fixtures";

const GUESSED_BUCKETS = ["avatars", "uploads", "backups", "public"];
const LIST_LIMIT = 5;

async function listBlocked(client: SupabaseClient, bucket: string): Promise<Outcome> {
  const { data, error } = await client.storage.from(bucket).list("", { limit: LIST_LIMIT });
  if (error) return { refused: true, got: errorText(error) };
  return { refused: data.length === 0, got: `${data.length} objects` };
}

// Grupas, kuru saturu lietotājs drīkst redzēt: publiskās un tās, kurās viņš ir biedrs. Viesim tikai publiskās.
async function visibleClubFolders(f: Fixture, userId: string | null): Promise<Set<string>> {
  const res = await f.db.query<{ id: string }>(
    "select id from clubs where visibility = 'public' or is_main or id in (select club_id from club_members where user_id = $1)",
    [userId],
  );
  return new Set(res.rows.map((r) => r.id));
}

async function listOnlyVisible(client: SupabaseClient, bucket: string, visible: Set<string>, privateClubId: string): Promise<Outcome> {
  const { data, error } = await client.storage.from(bucket).list("", { limit: 100 });
  if (error) return { refused: true, got: errorText(error) };
  const hidden = data.filter((o) => !visible.has(o.name) || o.name === privateClubId);
  return { refused: hidden.length === 0, got: `${data.length} folders, ${hidden.length} not visible` };
}

async function downloadBlocked(client: SupabaseClient, bucket: string, path: string): Promise<Outcome> {
  const { data, error } = await client.storage.from(bucket).download(path);
  if (error) return { refused: true, got: errorText(error) };
  return { refused: !data, got: data ? `downloaded ${data.size} bytes` : "empty" };
}

export async function storageAttempts(f: Fixture): Promise<Attempt[]> {
  const { data: buckets, error } = await f.admin.storage.listBuckets();
  if (error) throw new Error(`listBuckets ar servisa atslēgu: ${error.message}`);
  const names = [...new Set([...buckets.map((b) => b.name), ...GUESSED_BUCKETS])];
  const clients: Array<[string, SupabaseClient]> = [
    ["attacker", f.attacker],
    ["anon", f.anon],
  ];
  const listBuckets: Attempt[] = clients.map(([who, client]) => ({
    group: "storage",
    name: `${who} listBuckets (${buckets.length} exist)`,
    expected: "error or 0 buckets",
    run: async () => {
      const res = await client.storage.listBuckets();
      if (res.error) return { refused: true, got: errorText(res.error) };
      return { refused: res.data.length === 0, got: `${res.data.length} buckets` };
    },
  }));
  const perBucket: Attempt[] = [];
  for (const name of names) {
    const objects = buckets.some((b) => b.name === name)
      ? ((await f.admin.storage.from(name).list("", { limit: 1 })).data ?? [])
      : [];
    const firstObject = objects[0]?.name;
    for (const [who, client] of clients) {
      // attachments mapes ir grupu ID. Publiskas grupas faili ir publiski, tāpēc to mapes drīkst redzēt (cikls 17).
      const visible = name === "attachments" ? await visibleClubFolders(f, who === "attacker" ? f.attackerId : null) : null;
      perBucket.push({
        group: "storage",
        name: `${who} list bucket '${name}'`,
        expected: visible ? "only visible club folders" : "error or 0 objects",
        run: () => (visible ? listOnlyVisible(client, name, visible, f.privateClub.id) : listBlocked(client, name)),
      });
      if (firstObject) {
        perBucket.push({
          group: "storage",
          name: `${who} download from '${name}'`,
          expected: "error",
          run: () => downloadBlocked(client, name, firstObject),
        });
      }
    }
  }
  return [...listBuckets, ...perBucket];
}

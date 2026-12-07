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
      perBucket.push({
        group: "storage",
        name: `${who} list bucket '${name}'`,
        expected: "error or 0 objects",
        run: () => listBlocked(client, name),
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

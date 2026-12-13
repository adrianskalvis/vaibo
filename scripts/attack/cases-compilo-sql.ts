// Compilo SQL mākoņa kopijas (v38, v41 vietas main, db2, db3). Spainī compilo-sql lietotājs raksta un lasa
// tikai <savs_id>/main.tar.gz, db2.tar.gz, db3.tar.gz. Citi nosaukumi un svešas mapes ir aizliegti.
import { errorText, storageDeleteBlocked, storageObjectExists, type Attempt, type Outcome } from "./check";
import type { Fixture } from "./fixtures";

const BUCKET = "compilo-sql";
const GZIP = "application/gzip";
// gzip galvene: spainis pieņem tikai application/gzip, saturu nepārbauda.
const GZIP_BYTES = Buffer.from([0x1f, 0x8b, 0x08, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x03, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);

export type CompiloSqlCreated = { paths: string[] };

const gzip = () => new Blob([GZIP_BYTES], { type: GZIP });

async function uploadBlocked(f: Fixture, created: CompiloSqlCreated, path: string): Promise<Outcome> {
  const existed = await storageObjectExists(f.db, BUCKET, path);
  const { error } = await f.attacker.storage.from(BUCKET).upload(path, gzip(), { contentType: GZIP, upsert: true });
  if (error) return { refused: true, got: errorText(error) };
  if (!existed) created.paths.push(path);
  return { refused: false, got: "uploaded" };
}

async function downloadBlocked(f: Fixture, path: string): Promise<Outcome> {
  const { data, error } = await f.attacker.storage.from(BUCKET).download(path);
  if (error) return { refused: true, got: errorText(error) };
  return { refused: !data, got: data ? `downloaded ${data.size} bytes` : "empty" };
}

// Upura db3 ieliek serveris uzreiz: uzbrucēja saraksts to neredz (storage "attacker list bucket").
async function seedVictimFile(f: Fixture, created: CompiloSqlCreated): Promise<string> {
  const victimDb3 = `${f.victimId}/db3.tar.gz`;
  const { error } = await f.admin.storage.from(BUCKET).upload(victimDb3, gzip(), { contentType: GZIP, upsert: true });
  if (error) throw new Error(`upura db3: ${error.message}`);
  created.paths.push(victimDb3);
  return victimDb3;
}

// Uzbrucēja paša db2 (v41 atļauta vieta) augšupielādē tikai izpildes laikā, pēc storage saraksta mēģinājumiem,
// citādi "attacker list bucket 'compilo-sql'" redzētu savu mapi. Neizdošanās ir izņēmums, tātad FAIL.
async function uploadOwnDb2(f: Fixture, created: CompiloSqlCreated): Promise<void> {
  const ownDb2 = `${f.attackerId}/db2.tar.gz`;
  const { error } = await f.attacker.storage.from(BUCKET).upload(ownDb2, gzip(), { contentType: GZIP, upsert: true });
  if (error) throw new Error(`uzbrucēja db2 augšupielāde (v41 vieta): ${error.message}`);
  created.paths.push(ownDb2);
}

export async function compiloSqlAttempts(f: Fixture, created: CompiloSqlCreated): Promise<Attempt[]> {
  const victimDb3 = await seedVictimFile(f, created);
  const g = "compilo-sql";
  const upload = (name: string, path: string): Attempt => ({ group: g, name, expected: "error", run: () => uploadBlocked(f, created, path) });
  return [
    {
      group: g,
      name: "attacker upload own db4.tar.gz (after own db2)",
      expected: "error",
      run: async () => {
        await uploadOwnDb2(f, created);
        return uploadBlocked(f, created, `${f.attackerId}/db4.tar.gz`);
      },
    },
    upload("attacker upload own other.tar.gz", `${f.attackerId}/other.tar.gz`),
    upload("attacker upload victim db2.tar.gz", `${f.victimId}/db2.tar.gz`),
    upload("attacker overwrite victim db3.tar.gz", victimDb3),
    { group: g, name: "attacker download victim db3.tar.gz", expected: "error", run: () => downloadBlocked(f, victimDb3) },
    {
      group: g,
      name: "attacker delete victim db3.tar.gz",
      expected: "object still exists",
      run: () => storageDeleteBlocked(f.db, BUCKET, victimDb3, () => f.attacker.storage.from(BUCKET).remove([victimDb3])),
    },
  ];
}

export async function cleanupCompiloSqlFixture(f: Pick<Fixture, "admin"> | null, created: CompiloSqlCreated): Promise<string[]> {
  if (!f || created.paths.length === 0) return [];
  const { error } = await f.admin.storage.from(BUCKET).remove(created.paths);
  return error ? [`compilo-sql storage: ${error.message}`] : [];
}

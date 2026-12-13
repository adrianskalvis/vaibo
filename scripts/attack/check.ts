// Uzbrukuma mēģinājumu palīgi. Atteikums = kļūda vai 0 rindu, rakstīšanai stāvoklis nemainās.
import type { Client } from "pg";

export type Outcome = { refused: boolean; got: string };
export type Attempt = { group: string; name: string; expected: string; run: () => Promise<Outcome> };

type ApiError = { code?: string; message: string } | null;
type ApiResult = { data: unknown; error: ApiError };

const MAX_ERROR_CHARS = 60;

export function errorText(error: NonNullable<ApiError>): string {
  return `error ${error.code ?? "?"} ${error.message.slice(0, MAX_ERROR_CHARS)}`.trim();
}

function rowCount(data: unknown): number {
  if (Array.isArray(data)) return data.length;
  return data == null ? 0 : 1;
}

// Lasīšana: atteikums ir kļūda vai tukšs rezultāts.
export async function readBlocked(query: PromiseLike<ApiResult>): Promise<Outcome> {
  const { data, error } = await query;
  if (error) return { refused: true, got: errorText(error) };
  const n = rowCount(data);
  return { refused: n === 0, got: `${n} rows` };
}

async function snapshot(db: Client, sql: string, params: readonly unknown[]): Promise<string> {
  const res = await db.query(sql, [...params]);
  return JSON.stringify(res.rows);
}

// Rakstīšana vai rpc ar blakusefektu: atteikums ir nemainīgs stāvoklis, ko nolasa ar pg (RLS neattiecas).
export async function writeBlocked(
  db: Client,
  stateSql: string,
  params: readonly unknown[],
  action: () => PromiseLike<ApiResult>,
): Promise<Outcome> {
  const before = await snapshot(db, stateSql, params);
  const { error } = await action();
  const after = await snapshot(db, stateSql, params);
  const changed = before !== after;
  const errorPart = error ? errorText(error) : "no error";
  return { refused: !changed, got: `${errorPart}; ${changed ? "STATE CHANGED" : "unchanged"}` };
}

// Storage objekta esamība no tabulas storage.objects (pg, bez RLS). API lejupielādes kļūda vairs neizskatās pēc dzēšanas.
export async function storageObjectExists(db: Client, bucket: string, path: string): Promise<boolean> {
  const res = await db.query("select 1 from storage.objects where bucket_id = $1 and name = $2", [bucket, path]);
  return (res.rowCount ?? 0) > 0;
}

// Dzēšanas mēģinājums: atteikums ir objekts, kas pēc remove joprojām ir storage.objects.
export async function storageDeleteBlocked(db: Client, bucket: string, path: string, remove: () => PromiseLike<{ error: ApiError }>): Promise<Outcome> {
  if (!(await storageObjectExists(db, bucket, path))) throw new Error(`fikstūras objekts nav atrasts: ${bucket}`);
  const { error } = await remove();
  const exists = await storageObjectExists(db, bucket, path);
  return { refused: exists, got: `${error ? errorText(error) : "no error"}; ${exists ? "object still exists" : "OBJECT DELETED"}` };
}

// rpc bez novērojama stāvokļa: atteikums ir kļūda vai tukša atbilde. Atgriezto vērtību neizdrukā.
export async function callBlocked(action: () => PromiseLike<ApiResult>): Promise<Outcome> {
  const { data, error } = await action();
  if (error) return { refused: true, got: errorText(error) };
  const n = rowCount(data);
  return { refused: n === 0, got: n === 0 ? "empty result" : `returned a value (${typeof data})` };
}

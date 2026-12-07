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

// rpc bez novērojama stāvokļa: atteikums ir kļūda vai tukša atbilde. Atgriezto vērtību neizdrukā.
export async function callBlocked(action: () => PromiseLike<ApiResult>): Promise<Outcome> {
  const { data, error } = await action();
  if (error) return { refused: true, got: errorText(error) };
  const n = rowCount(data);
  return { refused: n === 0, got: n === 0 ? "empty result" : `returned a value (${typeof data})` };
}

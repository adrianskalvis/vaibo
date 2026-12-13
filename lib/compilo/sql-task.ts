// SQL uzdevums ar automātisku pārbaudi (BACKLOG 32, migrācija v40). Skolotājs dod sākuma SQL un pareizo vaicājumu,
// pārlūks izpilda tos Compilo smilškastē un sūta gaidīto rezultātu. Skolēna rezultātu salīdzina datubāze.
// Šeit tikai tīras funkcijas: izvades lasīšana, rezultāta forma un latviskie teksti.
import { z } from "zod";
import { SQL_MAX_COLUMNS, SQL_MAX_ROWS, type SqlTable } from "@/lib/compilo/runner-sql";

export const SQL_SETUP_MAX = 20_000;
// Robežas kā migrācijā v40: vaicājums līdz 20 000 zīmēm (iesniegumā nonāk pirmās 2000),
// rezultāts jsonb līdz 256 KB. JSON teksta garums ir tuvs jsonb izmēram, tāpēc te ar rezervi.
export const SQL_QUERY_MAX = 20_000;
export const SQL_RESULT_MAX_CHARS = 250_000;

export type CheckResult = { columns: string[]; rows: string[][] };
export type CheckReason = "columns" | "row_count" | "rows";
export type CheckResponse = { passed: boolean; reason: CheckReason | null; status: string | null };

// Izvades rinda no components/compilo/useRunner.ts (tikai vajadzīgie lauki).
type Line = { stream: "stdout" | "stderr" | "info"; text: string } | { stream: "table"; text: ""; table: SqlTable };
export type RunOutcome = { ok: true; table: SqlTable | null } | { ok: false; error: string };

export const checkResultSchema = z
  .object({
    columns: z.array(z.string().max(1001)).min(1).max(SQL_MAX_COLUMNS),
    rows: z.array(z.array(z.string().max(1001)).max(SQL_MAX_COLUMNS)).max(SQL_MAX_ROWS),
  })
  .refine((r) => r.rows.every((row) => row.length === r.columns.length), "Rindās jābūt tikpat kolonnām kā virsrakstā.");

// Sākuma SQL un vaicājums vienā izpildē. Semikols starp tiem, ja skolotājs to aizmirsa.
export function composeSql(setup: string, query: string): string {
  const head = setup.trim();
  if (!head) return query;
  return `${head.endsWith(";") ? head : `${head};`}\n${query}`;
}

export function lastTable(output: readonly Line[]): SqlTable | null {
  for (let i = output.length - 1; i >= 0; i -= 1) {
    const line = output[i];
    if (line.stream === "table") return line.table;
  }
  return null;
}

export function errorText(output: readonly Line[]): string {
  return output
    .filter((line) => line.stream === "stderr")
    .map((line) => line.text)
    .join("")
    .trim();
}

export function runOutcome(output: readonly Line[], failed: boolean): RunOutcome {
  if (failed) return { ok: false, error: errorText(output) || "Vaicājums neizdevās." };
  return { ok: true, table: lastTable(output) };
}

// Rezultāts pārbaudei. Ja rindu ir vairāk par 500, smilškaste rāda tikai daļu, un salīdzināt nevar.
export function toCheckResult(table: SqlTable | null): { ok: true; result: CheckResult } | { ok: false; error: string } {
  if (!table || table.columns.length === 0) return { ok: false, error: "Vaicājums neatgrieza tabulu. Pēdējai komandai jābūt SELECT." };
  if (table.total > table.rows.length)
    return { ok: false, error: `Rindu ir par daudz (${table.total}), pārbaudei der līdz ${SQL_MAX_ROWS}. Sašaurini ar WHERE vai LIMIT.` };
  const result = { columns: [...table.columns], rows: table.rows.map((row) => [...row]) };
  if (JSON.stringify(result).length > SQL_RESULT_MAX_CHARS) return { ok: false, error: "Rezultāts ir par lielu pārbaudei. Atlasi mazāk kolonnu vai rindu." };
  return { ok: true, result };
}

const REASONS: Record<CheckReason, string> = {
  columns: "Kolonnas nesakrīt. Pārbaudi, ko atlasi aiz SELECT.",
  row_count: "Rindu skaits nesakrīt. Pārbaudi WHERE.",
  rows: "Rindu skaits sakrīt, saturs nē. Pārbaudi WHERE.",
};

export function reasonText(reason: CheckReason | null): string {
  return reason ? REASONS[reason] : "Rezultāts nesakrīt. Izlabo vaicājumu un pārbaudi vēlreiz.";
}

// rpc_check_sql_assignment atbilde jsonb. Nezināmu formu uzskata par neizturētu pārbaudi.
export function parseCheckResponse(value: unknown): CheckResponse {
  const v = value as Partial<Record<keyof CheckResponse, unknown>> | null;
  if (!v || typeof v !== "object") return { passed: false, reason: null, status: null };
  const reason = typeof v.reason === "string" && v.reason in REASONS ? (v.reason as CheckReason) : null;
  return { passed: v.passed === true, reason, status: typeof v.status === "string" ? v.status : null };
}

// rpc_sql_check_expected atbilde. Nederīgu formu rāda kā "nav".
export function parseCheckResult(value: unknown): CheckResult | null {
  const parsed = checkResultSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export type SqlCheckSetup = { setup: string; ordered: boolean };

// rpc_sql_check_setup atgriež tabulu: 0 rindu, ja pārbaudes nav, citādi vienu rindu.
export function parseSqlSetup(value: unknown): SqlCheckSetup | null {
  const row = (Array.isArray(value) ? value[0] : value) as { setup_sql?: unknown; ordered?: unknown } | null | undefined;
  if (!row || typeof row !== "object" || typeof row.setup_sql !== "string") return null;
  return { setup: row.setup_sql, ordered: row.ordered === true };
}

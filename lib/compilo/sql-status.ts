// Compilo SQL kopsavilkums klases skolotājam (BACKLOG 32, migrācija v39): tabulas ar kolonnām un pēdējie vaicājumi.
// Datubāze to pārbauda vēlreiz (vaibo_compilo_sql_status_ok). Šeit tikai apgriež līdz tām pašām robežām.
import type { SqlColumn, SqlSchema } from "@/lib/compilo/runner-sql";

export const STATUS_MAX_TABLES = 50;
export const STATUS_MAX_COLUMNS = 100;
export const STATUS_MAX_NAME = 63;
export const STATUS_MAX_QUERIES = 10;
export const STATUS_MAX_QUERY_CHARS = 2000;
// Datubāze atļauj 64 KB kopā. Atstāj rezervi jsonb formātam.
export const STATUS_MAX_BYTES = 60_000;

export type SqlStatus = { tables: { name: string; columns: SqlColumn[] }[]; queries: string[] };

// Griež pēc koda punktiem: pārgriezta emocijzīme jsonb nederētu.
function cut(text: string): string {
  return Array.from(text).slice(0, STATUS_MAX_NAME).join("") || "?";
}

function bytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

export function buildSqlStatus(schema: SqlSchema, history: readonly string[]): SqlStatus {
  const tables = schema.tables.slice(0, STATUS_MAX_TABLES).map((t) => ({
    name: cut(t.name),
    columns: t.columns.slice(0, STATUS_MAX_COLUMNS).map((c) => ({
      name: cut(c.name),
      type: cut(c.type),
      pk: c.pk,
      fk: c.fk === null ? null : cut(c.fk),
    })),
  }));
  const queries = history
    .filter((q) => Array.from(q).length <= STATUS_MAX_QUERY_CHARS)
    .slice(0, STATUS_MAX_QUERIES);
  // Vecākie vaicājumi iet ārā pirmie, līdz kopsavilkums ietilpst robežā.
  while (queries.length > 0 && bytes({ tables, queries }) > STATUS_MAX_BYTES) queries.pop();
  return { tables, queries };
}

// Skolotāja lapā dati nāk no datubāzes kā jsonb. Nederīgu formu rāda kā tukšu.
export function parseSqlStatus(tables: unknown, queries: unknown): SqlStatus {
  const okTables = Array.isArray(tables)
    ? tables.filter(
        (t): t is SqlStatus["tables"][number] =>
          !!t && typeof t.name === "string" && Array.isArray(t.columns) &&
          t.columns.every((c: Partial<SqlColumn>) => c && typeof c.name === "string" && typeof c.type === "string"),
      )
    : [];
  const okQueries = Array.isArray(queries) ? queries.filter((q): q is string => typeof q === "string") : [];
  return { tables: okTables, queries: okQueries };
}

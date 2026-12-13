"use client";

// Compilo SQL (BACKLOG 32): viena SELECT rezultāts ar rindu skaitu un izpildes laiku.
// ms null: saglabāts rezultāts bez mērīta laika (skolotāja SQL pārbaude), laiku nerāda.
import type { SqlTable } from "@/lib/compilo/runner-sql";

export function SqlResultTable({ table }: { table: Omit<SqlTable, "ms"> & { ms: number | null } }) {
  const shown = table.rows.length;
  return (
    <span className="my-2 block whitespace-normal" data-testid="sql-result">
      <span className="block overflow-x-auto">
        <table className="border-collapse font-mono text-[13px]">
          <thead>
            <tr>
              {table.columns.map((c, i) => (
                <th key={i} scope="col" className="border-b border-line/50 bg-raised px-2 py-1 text-left font-semibold">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row, r) => (
              <tr key={r}>
                {row.map((cell, i) => (
                  <td key={i} className={cell === "NULL" ? "border-b border-line/50 px-2 py-1 text-muted" : "border-b border-line/50 px-2 py-1"}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </span>
      <span className="mt-1 block text-muted tabular-nums">
        {table.total % 10 === 1 && table.total % 100 !== 11 ? `${table.total} rinda` : `${table.total} rindas`}
        {shown < table.total && `, parādītas pirmās ${shown}`}
        {table.ms !== null && `, ${table.ms} ms`}
      </span>
    </span>
  );
}

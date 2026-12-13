// Viena skolēna SQL darbs skolotāja lapā /g/[slug]/sql (BACKLOG 32): tabulas ar kolonnām un pēdējie vaicājumi.
import { Avatar } from "@/components/ui/Avatar";
import type { StudentSql } from "@/lib/data/compilo";
import { plural, timeAgo } from "@/lib/format";

export function StudentSqlCard({ student }: { student: StudentSql }) {
  const { tables, queries } = student.status;
  const name = student.displayName || student.username;
  return (
    <article className="rounded-[20px] bg-surface p-4" data-testid="student-sql" aria-label={name}>
      <header className="flex items-center gap-3">
        <Avatar name={name} src={student.avatarUrl} userId={student.userId} size={36} />
        <div className="min-w-0">
          <h2 className="truncate font-semibold">{name}</h2>
          <p className="text-sm text-muted">
            {student.updatedAt
              ? `${tables.length} ${plural(tables.length, "tabula", "tabulas")}, pēdējā palaišana ${timeAgo(student.updatedAt)}`
              : "Compilo SQL vēl nav atvērts."}
          </p>
        </div>
      </header>
      {tables.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {tables.map((t, i) => (
            <li key={`${t.name}-${i}`} className="rounded-[8px] bg-raised px-3 py-2 text-sm">
              <p className="font-mono font-semibold">{t.name}</p>
              <p className="font-mono text-[13px] text-muted">
                {t.columns.map((c) => `${c.name}${c.pk ? " PK" : ""}${c.fk ? ` → ${c.fk}` : ""}`).join(", ")}
              </p>
            </li>
          ))}
        </ul>
      )}
      {queries.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="min-h-11 cursor-pointer content-center font-semibold text-muted md:min-h-9">
            Pēdējie vaicājumi ({queries.length})
          </summary>
          <ol className="space-y-2">
            {queries.map((q, i) => (
              <li key={i}>
                <pre className="whitespace-pre-wrap break-words rounded-[12px] bg-bg p-3 font-mono text-[13px]">{q}</pre>
              </li>
            ))}
          </ol>
        </details>
      )}
    </article>
  );
}

import { Check, Minus } from "@phosphor-icons/react/dist/ssr";
import { COMPARE_ROWS } from "@/lib/plus/perks";

function Cell({ value, plus }: { value: string | boolean; plus?: boolean }) {
  if (value === true) return <Check weight="bold" size={20} className={plus ? "mx-auto text-[var(--plume-ink)]" : "mx-auto"} aria-label="ir" />;
  if (value === false) return <Minus weight="bold" size={20} className="mx-auto text-muted" aria-label="nav" />;
  return <span className={plus ? "font-semibold text-[var(--plume-ink)]" : undefined}>{value}</span>;
}

// Salīdzinājums: katra rinda no lib/plus/perks.ts. Rindām, kas vēl nestrādā, ir zīme "Drīz".
export function CompareTable() {
  return (
    <div className="overflow-hidden rounded-[20px] bg-surface">
      <table className="w-full text-left text-sm md:text-base">
        <caption className="sr-only">Bez un ar Vaibo+</caption>
        <thead>
          <tr className="bg-raised">
            <th scope="col" className="p-3 md:p-4">
              Kas
            </th>
            <th scope="col" className="w-20 p-3 text-center md:w-36 md:p-4">
              Bez
            </th>
            <th scope="col" className="w-24 bg-plume p-3 text-center text-on-color md:w-36 md:p-4">
              Ar Vaibo+
            </th>
          </tr>
        </thead>
        <tbody>
          {COMPARE_ROWS.map((r) => (
            <tr key={r.label} className="border-t border-line/50">
              <th scope="row" className="p-3 font-normal md:p-4">
                {r.label}
                {!r.ready && <span className="ml-2 rounded-[8px] bg-raised px-2 py-0.5 text-xs text-muted">Drīz</span>}
              </th>
              <td className="p-3 text-center md:p-4">
                <Cell value={r.free} />
              </td>
              <td className="p-3 text-center md:p-4">
                <Cell value={r.plus} plus />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

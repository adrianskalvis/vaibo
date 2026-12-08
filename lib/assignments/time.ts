// Termiņi: skolotājs ievada Rīgas laiku, datubāze glabā UTC.
const TZ = "Europe/Riga";
const LOCAL_INPUT = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const partsFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function rigaParts(date: Date) {
  const parts = partsFmt.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), min: get("minute") };
}

// Rīgas nobīde no UTC minūtēs konkrētā brīdī (120 ziemā, 180 vasarā).
function rigaOffsetMinutes(date: Date): number {
  const p = rigaParts(date);
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min);
  return Math.round((asUtc - Math.floor(date.getTime() / MINUTE_MS) * MINUTE_MS) / MINUTE_MS);
}

// "2026-12-10T23:59" Rīgas laikā uz UTC ISO. Nederīgai vērtībai null.
export function rigaLocalToUtc(value: string): string | null {
  const m = LOCAL_INPUT.exec(value);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  const naive = Date.UTC(y, mo - 1, d, h, mi);
  // Divi soļi: pirmā nobīde var būt no otras laika joslas puses, ja brīdis ir pie pārejas.
  const first = naive - rigaOffsetMinutes(new Date(naive)) * MINUTE_MS;
  const utc = naive - rigaOffsetMinutes(new Date(first)) * MINUTE_MS;
  const back = rigaParts(new Date(utc));
  if (back.y !== y || back.m !== mo || back.d !== d) return null;
  return new Date(utc).toISOString();
}

// UTC ISO uz "2026-12-10T23:59" laukam <input type="datetime-local">.
export function utcToRigaLocal(iso: string): string {
  const p = rigaParts(new Date(iso));
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${p.y}-${pad(p.m)}-${pad(p.d)}T${pad(p.h)}:${pad(p.min)}`;
}

function rigaDayNumber(date: Date): number {
  const p = rigaParts(date);
  return Math.floor(Date.UTC(p.y, p.m - 1, p.d) / DAY_MS);
}

const timeFmt = new Intl.DateTimeFormat("lv-LV", { timeZone: TZ, hour: "2-digit", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat("lv-LV", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" });

// "šodien 23:59", "rīt 14:00", "vakar 09:00" vai "pk, 11. dec. 23:59".
export function dueLabel(iso: string, now: Date = new Date()): string {
  const due = new Date(iso);
  const days = rigaDayNumber(due) - rigaDayNumber(now);
  const time = timeFmt.format(due);
  if (days === 0) return `šodien ${time}`;
  if (days === 1) return `rīt ${time}`;
  if (days === -1) return `vakar ${time}`;
  return `${dayFmt.format(due)} ${time}`;
}

// Cik stundu līdz termiņam (negatīvs, ja pagājis). Vajag zīmei "drīz".
export function hoursUntil(iso: string, now: Date = new Date()): number {
  return (new Date(iso).getTime() - now.getTime()) / HOUR_MS;
}

// Atkārtojams nejaušības avots (mulberry32), lai demo dati katru reizi izskatās vienādi.
const SEED = 20261207;
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;
const RIGA_UTC_OFFSET_HOURS = 2;
const EARLIEST_RIGA_HOUR = 8;

let state = SEED;

export function resetRandom(): void {
  state = SEED;
}

export function random(): number {
  state = (state + 0x6d2b79f5) | 0;
  let t = state;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function int(min: number, max: number): number {
  return min + Math.floor(random() * (max - min + 1));
}

export function float(min: number, max: number): number {
  return min + random() * (max - min);
}

export function chance(p: number): boolean {
  return random() < p;
}

export function pick<T>(items: readonly T[]): T {
  return items[Math.floor(random() * items.length)];
}

export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Neviens neraksta naktī: laiku pirms 08:00 pēc Rīgas pārbīda uz rītu.
export function daytime(date: Date): Date {
  const rigaHour = (date.getUTCHours() + RIGA_UTC_OFFSET_HOURS) % 24;
  if (rigaHour >= EARLIEST_RIGA_HOUR) return date;
  const shift = (EARLIEST_RIGA_HOUR - rigaHour) * HOUR_MS + int(0, 50) * MINUTE_MS;
  return new Date(date.getTime() + shift);
}

// Laiks pirms daysAgo dienām plus nejaušas stundas, ne vēlāk kā pirms 5 minūtēm.
export function pastTime(now: number, daysAgo: number, maxHours = 10): Date {
  const raw = new Date(now - daysAgo * DAY_MS - int(1, maxHours * 60) * MINUTE_MS - int(0, 59) * 1000);
  return clampPast(now, daytime(raw));
}

export function clampPast(now: number, date: Date): Date {
  const latest = now - 5 * MINUTE_MS;
  return date.getTime() > latest ? new Date(latest - int(0, 30) * MINUTE_MS) : date;
}

export function minutesLater(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * MINUTE_MS);
}

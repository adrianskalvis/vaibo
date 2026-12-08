// Vaibo+ priekšrocības un robežas. Viena vieta, ko lasa lapa, salīdzinājuma tabula un testi.
// `ready: false` nozīmē, ka kodā tā vēl nestrādā, un lapa to rāda ar zīmi "Drīz".

export const FREE_FILE_MB = 10;
export const PLUS_FILE_MB = 50;
export const FREE_GAME_SLOTS = 3;
export const PLUS_GAME_SLOTS = 10;
export const PLUS_EARLY_HOURS = 24; // events.plus_early_hours noklusējums
export const PLUS_TICKET_MULTIPLIER = 2; // enter_raffle: is_plus dod 2 biļetes

export interface CompareRow {
  label: string;
  free: string | boolean;
  plus: string | boolean;
  ready: boolean;
}

export const COMPARE_ROWS: readonly CompareRow[] = [
  { label: "Grupas, čats, forums un pasākumi", free: true, plus: true, ready: true },
  { label: "Emoji un GIF čatā", free: true, plus: true, ready: true },
  { label: "Vāka krāsas", free: "5", plus: "7", ready: true },
  { label: "Holo un Vaibo+ uzlīmes", free: false, plus: true, ready: true },
  { label: "Vārds čatā izceltā krāsā", free: false, plus: true, ready: true },
  { label: "Pieteikšanās pasākumiem", free: "kad atveras", plus: `${PLUS_EARLY_HOURS} h agrāk`, ready: true },
  { label: "Biļetes vienā izlozē", free: "1", plus: String(PLUS_TICKET_MULTIPLIER), ready: true },
  { label: "Balvas tikai Vaibo+ biedriem", free: false, plus: true, ready: true },
  { label: "Faila izmērs čatā", free: `${FREE_FILE_MB} MB`, plus: `${PLUS_FILE_MB} MB`, ready: false },
  { label: "Kustīgs avatārs", free: false, plus: true, ready: false },
  { label: "Vietas spēlēm", free: String(FREE_GAME_SLOTS), plus: String(PLUS_GAME_SLOTS), ready: false },
];

export function fileFits(sizeMb: number, plus: boolean): boolean {
  return sizeMb > 0 && sizeMb <= (plus ? PLUS_FILE_MB : FREE_FILE_MB);
}

// hoursUntilOpen: cik stundu līdz pieteikšanās atvēršanai visiem (0 vai mazāk: jau atvērts).
export function canRegister(hoursUntilOpen: number, plus: boolean): boolean {
  return hoursUntilOpen <= (plus ? PLUS_EARLY_HOURS : 0);
}

export function ticketsFor(entries: number, plus: boolean): number {
  return Math.max(0, Math.floor(entries)) * (plus ? PLUS_TICKET_MULTIPLIER : 1);
}

// Gada plāns ir 12 mēnešu kods sev. Ietaupījums pret 12 mēnešiem pa vienam.
export function yearlySavingCents(monthCents: number, yearCents: number): number {
  return Math.max(0, monthCents * 12 - yearCents);
}

// Projektu iesniegšanas noteikumi (BACKLOG punkts 23). Pats noteikums dzīvo datubāzē (migrācijas v20 un v20b):
// SHIP_DAILY_LIMIT jāsakrīt ar vaibo_ship_daily_limit(), un kļūdu kodi nāk no trigera un unikālā indeksa.

export const SHIP_DAILY_LIMIT = 3;

export interface DbError {
  code?: string | null;
  hint?: string | null;
}

// Pārvērš PostgREST kļūdu tekstā, kas pasaka iemeslu.
export function shipErrorMessage(error: DbError): string {
  if (error.code === "23505") return "Šis GitHub repozitorijs no tevis jau ir iesniegts. Iesniedz citu.";
  if (error.hint === "ship_daily_limit") return dailyLimitText();
  if (error.code === "42501") return "Tu neesi šīs grupas biedrs. Vispirms pievienojies grupai.";
  return "Projekts netika saglabāts. Pamēģini vēlreiz.";
}

export function dailyLimitText(): string {
  return `Šodien jau ir iesniegti ${SHIP_DAILY_LIMIT} projekti. Nākamo varēsi iesniegt rīt.`;
}

// "Šodien vēl vari iesniegt 2 no 3." Kad nav neviena, teksts pasaka, kad varēs atkal.
export function shipsLeftText(left: number): string {
  if (left <= 0) return dailyLimitText();
  return `Šodien vēl vari iesniegt ${left} no ${SHIP_DAILY_LIMIT}.`;
}

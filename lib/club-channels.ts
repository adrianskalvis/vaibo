// Grupas kanālu adreses un nosaukumi virsrakstā. Kopīgi lapai un kanāla izkārtojumam (app/(app)/g/[slug]/[kanals]).
export const CHANNEL_TITLES: Readonly<Record<string, string>> = {
  cats: "čats",
  forums: "forums",
  pasakumi: "pasākumi",
  projekti: "projekti",
  uzdevumi: "uzdevumi",
};

export const isChannelSlug = (kanals: string): boolean => Object.hasOwn(CHANNEL_TITLES, kanals);

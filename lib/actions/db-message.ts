// Kuru datubāzes kļūdu drīkst rādīt lietotājam. Latviski teksti no `raise exception` ir domāti lietotājam,
// angliskie (Postgres, PostgREST) nē. Latvisku tekstu pazīst pēc garumzīmēm vai pēc saraksta zemāk.

// Latviski teksti no migrācijām bez garumzīmēm. Bez šī saraksta lietotājs redzētu "Neizdevās" (K cikls 15).
const ASCII_LATVIAN = new Set([
  "Atbilde nav atrasta",
  "Balva ir beigusies",
  "Balva nav pieejama",
  "Birka nav atrasta",
  "Birka nav atrasta.",
  "Birku var izveidot tikai grupas administrators",
  "Birku var izveidot tikai grupas administrators.",
  "Darbs nav iesniegts.",
  "Galvenajai grupai grupu birku nav",
  "Grupa nav atrasta",
  "Grupa nav atrasta.",
  "Grupas birku var pielikt tikai grupas biedrs",
  "Iesniegums nav atrasts.",
  "Koda fragments nav atrasts.",
  "Kods nav atrasts",
  "Labot var tikai savu ierakstu",
  "Nepareiza atbilde",
  "Nepietiek XP",
  "Pieteikums nav atrasts",
  "Pieteikumus izskata tikai grupas administrators",
  "Profils nav atrasts",
  "Projekts nav atrasts",
  "Tu jau esi pieteicies",
  "Uzdevums nav atrasts",
  "Uzdevums nav atrasts.",
  "Vispirms iecel citu administratoru",
]);

const LATVIAN_LETTER = /[āčēģīķļņšūž]/i;
export const DB_FALLBACK = "Neizdevās. Pamēģini vēlreiz.";

export function userDbMessage(message: string, maxLength = 120, fallback = DB_FALLBACK): string {
  if (ASCII_LATVIAN.has(message)) return message;
  return LATVIAN_LETTER.test(message) && message.length < maxLength ? message : fallback;
}

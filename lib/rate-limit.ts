// Vienkāršs ātruma ierobežotājs servera atmiņā: ne vairāk kā `limit` reizes `windowMs` laikā vienai atslēgai.
// Vercel katrai funkcijas instancei ir sava atmiņa, tāpēc tas ir aizsargs pret vienu steidzīgu klientu,
// ne precīzs globāls limits. Datubāzes noteikumi (ziņu trigeris) paliek galvenā robeža.
import "server-only";

const MAX_KEYS = 5000;

export function createRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();
  return function allow(key: string, now = Date.now()): boolean {
    const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (recent.length >= limit) {
      hits.set(key, recent);
      return false;
    }
    hits.delete(key);
    hits.set(key, [...recent, now]);
    // Vecākās atslēgas izmet, lai atmiņa neaug bezgalīgi.
    if (hits.size > MAX_KEYS) {
      const oldest = hits.keys().next().value;
      if (oldest !== undefined) hits.delete(oldest);
    }
    return true;
  };
}

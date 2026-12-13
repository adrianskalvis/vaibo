// Supabase pieprasījumu žurnāls ātruma mērīšanai (BACKLOG punkts 34).
// Ieslēdzas tikai ar VAIBO_PERF_LOG=1. Žurnālā ir metode, ceļš bez vaicājuma parametriem un ilgums, bez galvenēm un atslēgām.
export const perfLogEnabled = process.env.VAIBO_PERF_LOG === "1";

export const timedFetch: typeof fetch = async (input, init) => {
  const started = performance.now();
  const response = await fetch(input, init);
  const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
  const ms = Math.round(performance.now() - started);
  console.log(`[sb] ${init?.method ?? "GET"} ${url.pathname} ${response.status} ${ms}ms`);
  return response;
};

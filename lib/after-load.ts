"use client";

const IDLE_TIMEOUT_MS = 3000;

// Izsauc `run`, kad lapa ir ielādēta (notikums `load`) un pārlūks ir brīvs (punkts 34).
// Lietošana: bibliotēkas, kas nav vajadzīgas pirmajam attēlojumam (Supabase klients, koda iekrāsošana).
// Telefonā tās citādi dalītu tīklu ar lielāko attēlu lapā, un LCP pieauga par sekundēm.
// Atgriež atcelšanas funkciju efektu tīrīšanai.
export function afterLoad(run: () => void): () => void {
  let idle: number | null = null;
  let timer: number | null = null;
  const schedule = () => {
    // Safari vecākās versijās requestIdleCallback nav, tad gaida IDLE_TIMEOUT_MS.
    if (typeof window.requestIdleCallback === "function") idle = window.requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS });
    else timer = globalThis.setTimeout(run, IDLE_TIMEOUT_MS) as unknown as number;
  };
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
  return () => {
    window.removeEventListener("load", schedule);
    if (idle !== null) window.cancelIdleCallback(idle);
    if (timer !== null) window.clearTimeout(timer);
  };
}

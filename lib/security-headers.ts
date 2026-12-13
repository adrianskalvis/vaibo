// Drošības galvenes visām lapām (BACKLOG K: CSP galvenes). Lieto next.config.ts.
// script-src atļauj 'unsafe-inline', jo Next.js App Router ieliek lapā iekļautus skriptus ar RSC datiem.
// Nonce prasītu katru lapu renderēt ar proxy galveni. To var ieviest vēlāk, CSP pārējās daļas jau tagad
// aizliedz ielādēt svešus skriptus, iframe, pluginus un sūtīt datus uz nezināmiem serveriem.
// Jauns ārējais serviss pārlūkā (piemēram, Stripe.js) jāpievieno attiecīgajā sarakstā.

const IMAGE_HOSTS = [
  "https://cdn.discordapp.com",
  "https://avatars.githubusercontent.com",
  "https://lh3.googleusercontent.com",
  // GIF ziņās un izvēlnē (lib/gif.ts būvē adreses tikai uz šo hostu).
  "https://media.giphy.com",
] as const;

// Ārējās lapas, uz kurām serveris pārsūta pēc formas (OAuth un Stripe Checkout).
const FORM_TARGETS = [
  "https://discord.com",
  "https://github.com",
  "https://accounts.google.com",
  "https://checkout.stripe.com",
] as const;

export function buildCsp(supabaseUrl: string | undefined, isDev: boolean): string {
  const supabase = supabaseUrl ? new URL(supabaseUrl).origin : "";
  const supabaseWs = supabase.replace(/^http(s?):/, "ws$1:");
  const directives: Record<string, readonly string[]> = {
    "default-src": ["'self'"],
    "script-src": ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : [])],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", ...IMAGE_HOSTS, supabase],
    "font-src": ["'self'"],
    // Video un audio failu skatītājā (punkts 27) nāk no Supabase Storage ar parakstītu saiti.
    "media-src": ["'self'", supabase],
    "connect-src": ["'self'", supabase, supabaseWs, ...(isDev ? ["ws://localhost:*"] : [])],
    "worker-src": ["'self'", "blob:"],
    // Vaibo Compilo (BACKLOG 31) ieliek savu smilškasti /compilo-runner kā iframe.
    "frame-src": ["'self'"],
    "frame-ancestors": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'", supabase, ...FORM_TARGETS],
    "manifest-src": ["'self'"],
  };
  const parts = Object.entries(directives).map(([name, values]) =>
    [name, ...values.filter(Boolean)].join(" "),
  );
  // upgrade-insecure-requests nav: tas lauztu `npm start` uz http://localhost. Vercel HTTPS nodrošina HSTS.
  return parts.join("; ");
}

export function securityHeaders(supabaseUrl: string | undefined, isDev: boolean) {
  return [
    { key: "Content-Security-Policy", value: buildCsp(supabaseUrl, isDev) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
    ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
  ];
}

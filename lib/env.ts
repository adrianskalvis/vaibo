// Visi vides mainīgie vienā vietā. Slepenās atslēgas lasa tikai serveris.
import "server-only";

const read = (name: string) => process.env[name]?.trim() || "";

export const serverEnv = {
  supabaseUrl: read("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseAnonKey: read("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
  serviceRoleKey: read("SUPABASE_SERVICE_ROLE_KEY"),
  discordBotToken: read("DISCORD_BOT_TOKEN"),
  discordGuildId: read("DISCORD_GUILD_ID"),
  discordWebhookUrl: read("DISCORD_WEBHOOK_URL"),
  stripeSecretKey: read("STRIPE_SECRET_KEY"),
  stripeWebhookSecret: read("STRIPE_WEBHOOK_SECRET"),
  stripePricePlus: read("STRIPE_PRICE_VAIBO_PLUS"),
  stackExchangeKey: read("STACKEXCHANGE_KEY"),
  giphyKey: read("GIPHY_API_KEY"),
  // Google Classroom piekļuves atjaunošanai (lib/classroom/tokens.ts). Tās pašas vērtības ir Supabase Google iestatījumos.
  googleClientId: read("GOOGLE_CLIENT_ID"),
  googleClientSecret: read("GOOGLE_CLIENT_SECRET"),
  // Google tokenu šifrēšanas atslēga (lib/classroom/seal.ts): 32 baiti base64, `openssl rand -base64 32`.
  classroomTokenKey: read("CLASSROOM_TOKEN_KEY"),
  // Iepriekšējā atslēga rotācijas laikā: tikai atvēršanai, jaunas vērtības šifrē ar CLASSROOM_TOKEN_KEY.
  classroomTokenKeyOld: read("CLASSROOM_TOKEN_KEY_OLD"),
  siteUrl: read("NEXT_PUBLIC_SITE_URL") || "http://localhost:3000",
};

const isTestStripeKey = (key: string) => key.startsWith("sk_test_") || key.startsWith("rk_test_");

// Karogi: ja atslēgas nav, funkcija ir gatava, bet izslēgta.
export const flags = {
  discordBot: Boolean(serverEnv.discordBotToken && serverEnv.discordGuildId),
  discordWebhook: serverEnv.discordWebhookUrl.startsWith("https://discord.com/api/webhooks/"),
  // sk_live_ atslēgu nelietojam nekad
  stripe: isTestStripeKey(serverEnv.stripeSecretKey),
  stripeWebhook: Boolean(serverEnv.stripeWebhookSecret),
  giphy: Boolean(serverEnv.giphyKey),
  devLogin: process.env.NODE_ENV === "development",
};

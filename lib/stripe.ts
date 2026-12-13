import "server-only";
import Stripe from "stripe";
import { flags, serverEnv } from "@/lib/env";

// Cenas centos. Testa režīms, īstu naudu neviens nemaksā.
export const PLUS_MONTH_CENTS = 299;
export const GIFT_CENTS: Record<1 | 3 | 12, number> = { 1: 299, 3: 799, 12: 2499 };
export const GIFT_MONTHS = [1, 3, 12] as const;

let client: Stripe | null = null;

// null, ja atslēgas nav vai tā nav testa atslēga (flags.stripe pieņem tikai sk_test_ un rk_test_).
export function getStripe(): Stripe | null {
  if (!flags.stripe) return null;
  client ??= new Stripe(serverEnv.stripeSecretKey);
  return client;
}

// Checkout izskats: Vaibo krāsas (globals.css --bg un --saule, uz saules Stripe liek tumšu tekstu), tikai karte, latviski.
export const CHECKOUT_LOOK = {
  locale: "lv",
  allowed_payment_method_types: ["card"],
  billing_address_collection: "auto",
  branding_settings: {
    display_name: "Vaibo",
    background_color: "#15172b",
    button_color: "#ffcb3d",
    border_style: "rounded",
  },
  custom_text: {
    submit: { message: "Testa režīms: karte 4242 4242 4242 4242, jebkurš vēlāks derīguma datums un jebkurš CVC." },
  },
} satisfies Partial<Stripe.Checkout.SessionCreateParams>;

export const euro = (cents: number) => `${(cents / 100).toFixed(2).replace(".", ",")} €`;

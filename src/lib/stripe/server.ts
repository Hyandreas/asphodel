import Stripe from "stripe";

let cached: Stripe | null = null;

export function getStripe() {
  if (cached) return cached;
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) {
    throw new Error(
      "STRIPE_SECRET_KEY is missing. Add it to .env.local to use billing."
    );
  }
  cached = new Stripe(key);
  return cached;
}

export const STRIPE_PRICES = {
  monthly: process.env.STRIPE_PRICE_MONTHLY ?? "",
  yearly: process.env.STRIPE_PRICE_YEARLY ?? "",
  student: process.env.STRIPE_PRICE_STUDENT ?? "",
} as const;

export type StripePlan = keyof typeof STRIPE_PRICES;

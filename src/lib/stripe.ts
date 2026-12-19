import Stripe from "stripe";

let client: Stripe | null = null;

export function stripeConfigured(): boolean {
  return (process.env.STRIPE_SECRET_KEY ?? "") !== "";
}

export function getStripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  if (key === "") {
    throw new Error("STRIPE_SECRET_KEY is not set");
  }
  client ??= new Stripe(key);
  return client;
}

export function siteOrigin(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL ?? "https://socialgym.club";
  return raw.replace(/\/+$/, "");
}

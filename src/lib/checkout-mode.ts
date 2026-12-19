/**
 * Which checkout the memberships page should use.
 *
 * `NEXT_PUBLIC_CHECKOUT_MODE=stripe|virtuagym` wins when set. Otherwise Stripe
 * is the default whenever a publishable key is present; without keys the UI
 * still prefers Stripe and shows a preview notice instead of a dead button.
 */

export type CheckoutMode = "stripe" | "virtuagym";

export function checkoutMode(): CheckoutMode {
  const flag = process.env.NEXT_PUBLIC_CHECKOUT_MODE;
  if (flag === "stripe" || flag === "virtuagym") return flag;
  if ((process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "") !== "") {
    return "stripe";
  }
  return "stripe";
}

export function stripePublishableConfigured(): boolean {
  return (process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? "") !== "";
}

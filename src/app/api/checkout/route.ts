import { NextResponse } from "next/server";
import type Stripe from "stripe";

import {
  getProduct,
  isCatalogProductId,
  MEMBERSHIP_UPSELL_ID,
  UPSELL_WINDOW_DAYS,
} from "@/lib/catalog";
import { getStripe, siteOrigin, stripeConfigured } from "@/lib/stripe";

export const runtime = "nodejs";

interface CheckoutBody {
  productId?: string;
  email?: string;
  name?: string;
  phone?: string;
  utm?: Record<string, string>;
  fbclid?: string;
  fbp?: string;
  fbc?: string;
  eventId?: string;
  couponCode?: string;
  previousSessionId?: string;
  goal?: string;
  marketingConsent?: boolean;
  firstVisitPromo?: boolean;
  successPath?: string;
  cancelPath?: string;
}

function clip(value: string | undefined, max = 450): string {
  if (value === undefined) return "";
  return value.slice(0, max);
}

function lineItem(
  product: NonNullable<ReturnType<typeof getProduct>>,
): Stripe.Checkout.SessionCreateParams.LineItem {
  const priceId = process.env[product.priceEnv] ?? "";
  if (priceId !== "") {
    return { price: priceId, quantity: 1 };
  }

  const priceData: Stripe.Checkout.SessionCreateParams.LineItem.PriceData = {
    currency: product.currency,
    unit_amount: product.amountCents,
    product_data: {
      name: product.name,
      description: product.description,
    },
  };

  if (product.mode === "subscription" && product.interval !== undefined) {
    priceData.recurring = {
      interval: product.interval,
      interval_count: product.intervalCount ?? 1,
    };
  }

  return { price_data: priceData, quantity: 1 };
}

const COACH_PRICE_TERMS =
  "Prueba gratis 1 día, después el primer mes 9,99 € y después 29,99 €/mes. El cobro es automático al acabar la prueba. Oferta por tiempo limitado.";

const COACH_FIRST_MONTH_COUPON = "coach-online-primer-mes-999";

/**
 * Coupon of (recurring price - first cycle price), duration "once". Attached to a
 * subscription that starts with a free trial it is applied to the first
 * invoice with an amount, i.e. the one after the trial (verified in Stripe test mode).
 */
async function firstCycleCoupon(
  stripe: Stripe,
  product: NonNullable<ReturnType<typeof getProduct>>,
): Promise<string> {
  const amountOff = product.amountCents - (product.firstCycleCents ?? 0);
  const id = `${COACH_FIRST_MONTH_COUPON}-${String(amountOff)}`;
  try {
    const existing = await stripe.coupons.retrieve(id);
    if (existing.valid) return existing.id;
  } catch {
    // not created yet
  }
  const coupon = await stripe.coupons.create({
    id,
    amount_off: amountOff,
    currency: "eur",
    duration: "once",
    name: "Primer mes 9,99 EUR",
  });
  return coupon.id;
}

async function upsellDiscount(
  stripe: Stripe,
  previousSessionId: string,
): Promise<Stripe.Checkout.SessionCreateParams.Discount[] | undefined> {
  const previous = await stripe.checkout.sessions.retrieve(previousSessionId);
  if (previous.payment_status !== "paid") return undefined;

  const previousProduct = getProduct(previous.metadata?.["productId"] ?? "");
  if (previousProduct?.type !== "gym_pass") return undefined;

  const created = previous.created * 1000;
  const ageDays = (Date.now() - created) / 86_400_000;
  if (ageDays > UPSELL_WINDOW_DAYS) return undefined;

  const amountOff = previous.amount_total ?? previousProduct.amountCents;
  if (amountOff <= 0) return undefined;

  const coupon = await stripe.coupons.create({
    amount_off: amountOff,
    currency: "eur",
    duration: "once",
    name: `Credito ${previousProduct.name}`,
    max_redemptions: 1,
  });

  return [{ coupon: coupon.id }];
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!stripeConfigured()) {
    return NextResponse.json(
      {
        error:
          "El pago con tarjeta aún no está activo en esta vista previa. Escríbenos por WhatsApp y te ayudamos a darte de alta.",
        preview: true,
      },
      { status: 503 },
    );
  }

  let body: CheckoutBody;
  try {
    body = (await request.json()) as CheckoutBody;
  } catch {
    return NextResponse.json({ error: "JSON no válido" }, { status: 400 });
  }

  const productId = body.productId ?? "";
  if (!isCatalogProductId(productId)) {
    return NextResponse.json({ error: "Producto no válido" }, { status: 400 });
  }

  const product = getProduct(productId);
  if (product === undefined) {
    return NextResponse.json({ error: "Producto no válido" }, { status: 400 });
  }

  const stripe = getStripe();
  const origin = siteOrigin();
  const utm = body.utm ?? {};

  const metadata: Record<string, string> = {
    productId: product.id,
    productType: product.type,
    eventId: clip(body.eventId),
    fbclid: clip(body.fbclid),
    fbp: clip(body.fbp),
    fbc: clip(body.fbc),
    utm_source: clip(utm["utm_source"]),
    utm_medium: clip(utm["utm_medium"]),
    utm_campaign: clip(utm["utm_campaign"]),
    utm_content: clip(utm["utm_content"]),
    utm_term: clip(utm["utm_term"]),
    email: clip(body.email),
    name: clip(body.name),
    phone: clip(body.phone),
  };

  const isFirstVisit =
    product.id === "pase-primera-visita" || body.firstVisitPromo === true;
  if (isFirstVisit) {
    metadata["first_visit_promo"] = "true";
    metadata["member_name"] = clip(body.name);
    metadata["member_phone"] = clip(body.phone);
    metadata["member_goal"] = clip(body.goal);
    metadata["marketing_consent"] =
      body.marketingConsent === false ? "false" : "true";
    metadata["gift_next_week"] = "day_or_class";
  }

  const safePath = (raw: string | undefined, fallback: string): string => {
    if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return fallback;
    return raw;
  };
  const defaultSuccess = "/gracias?session_id={CHECKOUT_SESSION_ID}";
  const defaultCancel = product.id.startsWith("hyrox-")
    ? "/hyrox-programas"
    : product.id === "pase-primera-visita"
      ? "/primera-visita"
      : "/empezar";

  const params: Stripe.Checkout.SessionCreateParams = {
    mode: product.mode,
    locale: "es",
    success_url: `${origin}${safePath(body.successPath, defaultSuccess)}`,
    cancel_url: `${origin}${safePath(body.cancelPath, defaultCancel)}`,
    line_items: [lineItem(product)],
    metadata,
    billing_address_collection: "auto",
    phone_number_collection: { enabled: product.collectPhone },
    allowed_payment_method_types: ["card"],
    allow_promotion_codes:
      product.type !== "membership" || body.previousSessionId === undefined,
  };

  if (body.email) params.customer_email = body.email;
  if (product.mode === "payment") params.customer_creation = "always";
  if (product.mode === "subscription") {
    params.subscription_data = { metadata };
    if (product.trialDays !== undefined) {
      params.subscription_data.trial_period_days = product.trialDays;
      params.payment_method_collection = "always";
    }
  }

  if (product.type === "coach") {
    // Full price shown on the Stripe payment page, whatever the Price/Product description says.
    params.custom_text = {
      submit: { message: COACH_PRICE_TERMS },
    };
  }

  let firstCycleDiscount = false;
  if (
    product.mode === "subscription" &&
    product.trialDays !== undefined &&
    product.firstCycleCents !== undefined
  ) {
    try {
      params.discounts = [{ coupon: await firstCycleCoupon(stripe, product) }];
      delete params.allow_promotion_codes; // Stripe rejects discounts + allow_promotion_codes
      firstCycleDiscount = true;
    } catch (error) {
      console.error("First cycle coupon failed", error);
      return NextResponse.json(
        { error: "No se ha podido iniciar el pago. Inténtalo de nuevo." },
        { status: 502 },
      );
    }
  }

  if (
    product.id === MEMBERSHIP_UPSELL_ID &&
    body.previousSessionId !== undefined &&
    body.previousSessionId !== ""
  ) {
    try {
      const discounts = await upsellDiscount(stripe, body.previousSessionId);
      if (discounts !== undefined) {
        params.discounts = discounts;
        delete params.allow_promotion_codes; // Stripe rejects discounts + allow_promotion_codes
        metadata["upsellFrom"] = body.previousSessionId;
      }
    } catch (error) {
      console.error("Upsell coupon failed", error);
    }
  } else if (body.couponCode && !firstCycleDiscount) {
    params.discounts = [{ coupon: body.couponCode }];
    delete params.allow_promotion_codes; // Stripe rejects discounts + allow_promotion_codes
  }

  try {
    const session = await stripe.checkout.sessions.create(params);
    if (session.url === null) {
      return NextResponse.json(
        { error: "Stripe no devolvió una URL de pago" },
        { status: 502 },
      );
    }
    return NextResponse.json({ url: session.url, id: session.id });
  } catch (error) {
    console.error("Checkout session failed", error);
    return NextResponse.json(
      { error: "No se ha podido iniciar el pago. Inténtalo de nuevo." },
      { status: 502 },
    );
  }
}

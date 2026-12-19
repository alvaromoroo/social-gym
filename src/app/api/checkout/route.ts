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

  const params: Stripe.Checkout.SessionCreateParams = {
    mode: product.mode,
    locale: "es",
    success_url: `${origin}/gracias?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${origin}${product.id.startsWith("hyrox-") ? "/hyrox-programas" : "/pagar"}`,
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
        params.allow_promotion_codes = false;
        metadata["upsellFrom"] = body.previousSessionId;
      }
    } catch (error) {
      console.error("Upsell coupon failed", error);
    }
  } else if (body.couponCode) {
    params.discounts = [{ coupon: body.couponCode }];
    params.allow_promotion_codes = false;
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

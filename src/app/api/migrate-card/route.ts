import { NextResponse } from "next/server";
import type Stripe from "stripe";

import { getProduct } from "@/lib/catalog";
import { firstOfNextMonthMadrid, isMigrationPlanId } from "@/lib/migration";
import { getStripe, siteOrigin, stripeConfigured } from "@/lib/stripe";

export const runtime = "nodejs";

interface Body { planId?: string; name?: string; email?: string; phone?: string; locale?: string }

const clip = (v: string | undefined, max = 200) => (v ?? "").trim().slice(0, max);

export async function POST(request: Request): Promise<NextResponse> {
  if (!stripeConfigured()) {
    return NextResponse.json({ error: "El pago con tarjeta aún no está activo. Escríbenos por WhatsApp y te ayudamos." }, { status: 503 });
  }
  let body: Body;
  try { body = (await request.json()) as Body; } catch { return NextResponse.json({ error: "JSON no válido" }, { status: 400 }); }

  const planId = body.planId ?? "";
  if (!isMigrationPlanId(planId)) return NextResponse.json({ error: "Cuota no válida" }, { status: 400 });
  const product = getProduct(planId);
  if (product?.interval === undefined) return NextResponse.json({ error: "Cuota no válida" }, { status: 400 });

  const name = clip(body.name);
  const email = clip(body.email).toLowerCase();
  const phone = clip(body.phone, 40);
  if (name.length < 3 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || phone.replace(/\D/g, "").length < 9) {
    return NextResponse.json({ error: "Revisa tu nombre, email y teléfono." }, { status: 400 });
  }

  const en = body.locale === "en";
  const path = en ? "/en/card" : "/tarjeta";
  const trialEnd = firstOfNextMonthMadrid();
  // Sin productId: el socio ya existe en el sistema, no se crea un alta nueva.
  const metadata: Record<string, string> = {
    migration_from_sepa: "true",
    member_name: name,
    member_email: email,
    member_phone: phone,
    plan_id: planId,
    first_charge_at: new Date(trialEnd * 1000).toISOString(),
  };

  const priceId = process.env[product.priceEnv] ?? "";
  const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = priceId !== ""
    ? { price: priceId, quantity: 1 }
    : {
        quantity: 1,
        price_data: {
          currency: product.currency,
          unit_amount: product.amountCents,
          product_data: { name: product.name, description: product.description },
          recurring: { interval: product.interval, interval_count: product.intervalCount ?? 1 },
        },
      };

  const origin = siteOrigin();
  const session = await getStripe().checkout.sessions.create({
    mode: "subscription",
    locale: en ? "en" : "es",
    line_items: [lineItem],
    customer_email: email,
    allowed_payment_method_types: ["card"],
    payment_method_collection: "always",
    billing_address_collection: "auto",
    metadata,
    subscription_data: {
      trial_end: trialEnd,
      metadata,
      trial_settings: { end_behavior: { missing_payment_method: "cancel" } },
    },
    custom_text: {
      submit: {
        message: en
          ? "€0 today. Your first card charge is on the 1st of next month. Cancel anytime."
          : "0 € hoy. Tu primer cobro con tarjeta será el día 1 del próximo mes. Cancelación en cualquier momento.",
      },
    },
    success_url: `${origin}${path}?ok=1`,
    cancel_url: `${origin}${path}?plan=${planId}`,
  });

  if (!session.url) return NextResponse.json({ error: "No se pudo abrir el pago" }, { status: 502 });
  return NextResponse.json({ url: session.url });
}

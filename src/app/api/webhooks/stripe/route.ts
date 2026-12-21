import { NextResponse } from "next/server";
import type Stripe from "stripe";

import { getProduct } from "@/lib/catalog";
import {
  fulfillCheckoutSession,
  fulfillInvoicePaid,
  fulfillSubscriptionDeleted,
  handleInvoicePaymentFailed,
} from "@/lib/fulfillment";
import { isMigrationPlanId, madridMorningUnix } from "@/lib/migration";
import {
  entryFromCheckoutSession,
  entryFromInvoice,
  logPaymentToSheet,
} from "@/lib/sheet-log";
import { getStripe, stripeConfigured } from "@/lib/stripe";

export const runtime = "nodejs";

/**
 * Crea la suscripción prorrateada al día 1 cuando el socio completa un Checkout mode="setup"
 * (renovación mensual en día != 1). Idempotente por migration_checkout_session_id.
 */
async function createProratedMigrationSubscription(
  stripe: Stripe,
  session: Stripe.Checkout.Session,
): Promise<Stripe.Subscription | undefined> {
  const customerId =
    typeof session.customer === "string"
      ? session.customer
      : session.customer?.id;
  if (!customerId) {
    throw new Error("Setup migration session missing customer");
  }

  // Idempotencia: si ya creamos la suscripción para esta sesión, no duplicar.
  const existingSubs = await stripe.subscriptions.list({
    customer: customerId,
    status: "all",
    limit: 20,
  });
  const alreadyCreated = existingSubs.data.find(
    (s) => s.metadata?.["migration_checkout_session_id"] === session.id,
  );
  if (alreadyCreated) return alreadyCreated;

  const setupIntentRef = session.setup_intent;
  const setupIntent =
    typeof setupIntentRef === "string"
      ? await stripe.setupIntents.retrieve(setupIntentRef)
      : setupIntentRef;
  const paymentMethodId =
    typeof setupIntent?.payment_method === "string"
      ? setupIntent.payment_method
      : setupIntent?.payment_method?.id;
  if (!paymentMethodId) {
    throw new Error("SetupIntent missing payment_method");
  }

  await stripe.customers.update(customerId, {
    invoice_settings: { default_payment_method: paymentMethodId },
  });

  const planId = session.metadata?.["plan_id"] ?? "mensual";
  const product = isMigrationPlanId(planId) ? getProduct(planId) : undefined;
  if (!product?.interval) {
    throw new Error(`Invalid migration plan_id: ${planId}`);
  }

  const renewalDate = session.metadata?.["renewal_date"] ?? "";
  const trialEnd = renewalDate
    ? madridMorningUnix(renewalDate)
    : Math.floor(Date.now() / 1000) + 86400;

  let priceId = process.env[product.priceEnv] ?? "";
  if (priceId === "") {
    // Fallback sin Price ID en env: creamos un producto/precio recurrente de Stripe.
    const createdProduct = await stripe.products.create({
      name: product.name,
      description: product.description,
      metadata: { catalog_id: product.id },
    });
    const createdPrice = await stripe.prices.create({
      product: createdProduct.id,
      currency: product.currency,
      unit_amount: product.amountCents,
      recurring: {
        interval: product.interval,
        interval_count: product.intervalCount ?? 1,
      },
    });
    priceId = createdPrice.id;
  }

  return stripe.subscriptions.create({
    customer: customerId,
    default_payment_method: paymentMethodId,
    items: [{ price: priceId, quantity: 1 }],
    trial_end: trialEnd,
    billing_cycle_anchor_config: { day_of_month: 1 },
    proration_behavior: "create_prorations",
    metadata: {
      ...(session.metadata ?? {}),
      migration_checkout_session_id: session.id,
    },
  });
}

/**
 * Aviso opcional por email (Resend) cuando se cobra una factura de un socio que pidió factura
 * para subirla a Anfix (gestion@socialgym.club). Nunca lanza ni bloquea el webhook.
 */
async function notifyInvoiceForAnfix(invoice: Stripe.Invoice): Promise<void> {
  const meta = invoice.parent?.subscription_details?.metadata;
  if (meta?.["needs_invoice"] !== "true") return;

  const amountEur = ((invoice.amount_paid ?? 0) / 100).toFixed(2);
  console.info(
    "[FACTURA_ANFIX_PENDIENTE]",
    JSON.stringify({
      invoice_id: invoice.id,
      invoice_number: invoice.number,
      amount_eur: amountEur,
      invoice_name: meta["invoice_name"],
      invoice_tax_id: meta["invoice_tax_id"],
      invoice_address: meta["invoice_address"],
      invoice_postal_code: meta["invoice_postal_code"],
      invoice_city: meta["invoice_city"],
      member_email: invoice.customer_email ?? meta["member_email"],
      hosted_invoice_url: invoice.hosted_invoice_url,
      invoice_pdf: invoice.invoice_pdf,
    }),
  );

  const apiKey = process.env.RESEND_API_KEY ?? "";
  const notifyTo = process.env.INVOICE_NOTIFY_EMAIL ?? "";
  if (apiKey === "" || notifyTo === "") return;

  const from =
    process.env.WELCOME_EMAIL_FROM ?? "Social Gym <hola@socialgym.club>";
  const subject = `Factura solicitada para Anfix · ${meta["invoice_name"] ?? invoice.customer_name ?? "Socio"} (${amountEur} €)`;
  const text = [
    "Un socio ha realizado un pago con solicitud de factura para Anfix:",
    "",
    `- Razón social / Nombre: ${meta["invoice_name"] ?? invoice.customer_name ?? ""}`,
    `- NIF / CIF: ${meta["invoice_tax_id"] ?? ""}`,
    `- Dirección: ${[meta["invoice_address"], meta["invoice_postal_code"], meta["invoice_city"]].filter(Boolean).join(", ")}`,
    `- Email socio: ${invoice.customer_email ?? meta["member_email"] ?? ""}`,
    `- Importe cobrado: ${amountEur} €`,
    `- Recibo Stripe: ${invoice.hosted_invoice_url ?? ""}`,
    `- PDF Stripe: ${invoice.invoice_pdf ?? ""}`,
  ].join("\n");

  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [notifyTo], subject, text }),
      signal: AbortSignal.timeout(6000),
    });
  } catch (err) {
    console.warn(
      "[FACTURA_ANFIX_PENDIENTE] Email notify failed:",
      err instanceof Error ? err.message : err,
    );
  }
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!stripeConfigured()) {
    return NextResponse.json({ received: true, skipped: true });
  }

  const secret = process.env.STRIPE_WEBHOOK_SECRET ?? "";
  if (secret === "") {
    console.info("Stripe webhook skipped: STRIPE_WEBHOOK_SECRET is not set");
    return NextResponse.json({ received: true, skipped: true });
  }

  const signature = request.headers.get("stripe-signature") ?? "";
  const payload = await request.text();
  const stripe = getStripe();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(payload, signature, secret);
  } catch (error) {
    console.error("Stripe webhook signature failed", error);
    return NextResponse.json({ error: "Firma no válida" }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        if (session.metadata?.["migration_from_sepa"] === "true") {
          let subscriptionId = session.subscription;
          if (
            session.mode === "setup" &&
            session.metadata["proration_to_day_1"] === "true"
          ) {
            const sub = await createProratedMigrationSubscription(
              stripe,
              session,
            );
            subscriptionId = sub?.id ?? subscriptionId;
          }
          // Socio existente que pasa de recibo SEPA a tarjeta: no se crea alta nueva.
          console.info(
            "[SEPA->tarjeta] migración completada",
            JSON.stringify({
              session: session.id,
              mode: session.mode,
              subscription: subscriptionId,
              customer: session.customer,
              plan_id: session.metadata["plan_id"],
              renewal_date: session.metadata["renewal_date"],
              proration_to_day_1: session.metadata["proration_to_day_1"],
              member_name: session.metadata["member_name"],
              member_email: session.metadata["member_email"],
              member_phone: session.metadata["member_phone"],
              first_charge_at: session.metadata["first_charge_at"],
              needs_invoice: session.metadata["needs_invoice"],
              invoice_name: session.metadata["invoice_name"],
              invoice_tax_id: session.metadata["invoice_tax_id"],
              livemode: event.livemode,
            }),
          );
          await logPaymentToSheet(
            entryFromCheckoutSession(session, event.livemode),
          );
          break;
        }
        // Antes del alta: aunque falle otra cosa, el cobro queda en la hoja (no bloquea).
        await logPaymentToSheet(
          entryFromCheckoutSession(session, event.livemode),
        );
        await fulfillCheckoutSession(session);
        break;
      }
      case "invoice.paid": {
        await logPaymentToSheet(
          entryFromInvoice(event.data.object, event.livemode),
        );
        await notifyInvoiceForAnfix(event.data.object);
        await fulfillInvoicePaid(event.data.object);
        break;
      }
      case "invoice.payment_failed": {
        handleInvoicePaymentFailed(event.data.object);
        break;
      }
      case "customer.subscription.trial_will_end": {
        // Informational: the trial ends in ~3 days (with the 1-day trial Stripe fires it at once).
        console.info("Trial will end", event.data.object.id);
        break;
      }
      case "customer.subscription.deleted": {
        await fulfillSubscriptionDeleted(event.data.object);
        break;
      }
      default:
        break;
    }
  } catch (error) {
    console.error("Stripe webhook handler failed", error);
    return NextResponse.json({ error: "Handler failed" }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}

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
 * Crea la suscripción de migración cuando el socio completa un Checkout mode="setup".
 * Garantiza que siempre se fije el payment_method como default del customer, se cree la
 * suscripción con idempotencyKey basada en session.id y se aplique el prorrateo al día 1
 * cuando corresponda.
 */
async function createMigrationSubscriptionFromSetup(
  stripe: Stripe,
  session: Stripe.Checkout.Session,
): Promise<Stripe.Subscription> {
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
  const nowUnix = Math.floor(Date.now() / 1000);
  const rawTrialEnd = renewalDate
    ? madridMorningUnix(renewalDate)
    : nowUnix + 86400;
  // Si el socio tardó en completar el checkout y la fecha ya quedó atrás, aseguramos un trial_end futuro válido.
  const trialEnd =
    rawTrialEnd <= nowUnix + 300 ? nowUnix + 600 : rawTrialEnd;

  let priceId = process.env[product.priceEnv] ?? "";
  if (priceId === "") {
    const createdProduct = await stripe.products.create(
      {
        name: product.name,
        description: product.description,
        metadata: { catalog_id: product.id },
      },
      { idempotencyKey: `migrate-prod-${product.id}-${session.id}` },
    );
    const createdPrice = await stripe.prices.create(
      {
        product: createdProduct.id,
        currency: product.currency,
        unit_amount: product.amountCents,
        recurring: {
          interval: product.interval,
          interval_count: product.intervalCount ?? 1,
        },
      },
      { idempotencyKey: `migrate-price-${product.id}-${session.id}` },
    );
    priceId = createdPrice.id;
  }

  const prorationToDay1 = session.metadata?.["proration_to_day_1"] === "true";

  const createParams: Stripe.SubscriptionCreateParams = {
    customer: customerId,
    default_payment_method: paymentMethodId,
    items: [{ price: priceId, quantity: 1 }],
    trial_end: trialEnd,
    ...(prorationToDay1
      ? {
          billing_cycle_anchor_config: { day_of_month: 1 },
          proration_behavior: "create_prorations",
        }
      : {}),
    metadata: {
      ...(session.metadata ?? {}),
      migration_checkout_session_id: session.id,
      sepa_cancel_pending: "true",
    },
  };

  return stripe.subscriptions.create(createParams, {
    idempotencyKey: `migrate-sub-${session.id}`,
  });
}

/**
 * Marca en Stripe Customer la baja pendiente del recibo SEPA y avisa al gimnasio
 * por log estructurado y por email (Resend) si RESEND_API_KEY está configurado.
 * Nunca lanza ni bloquea el webhook.
 */
async function markAndNotifySepaCancellation(
  stripe: Stripe,
  session: Stripe.Checkout.Session,
  subscriptionId: string | undefined,
  livemode: boolean,
): Promise<void> {
  const customerId =
    typeof session.customer === "string"
      ? session.customer
      : session.customer?.id;
  const meta = session.metadata ?? {};
  const memberName =
    meta["member_name"] ?? session.customer_details?.name ?? "Socio";
  const memberEmail =
    meta["member_email"] ??
    session.customer_details?.email ??
    session.customer_email ??
    "";
  const memberPhone =
    meta["member_phone"] ?? session.customer_details?.phone ?? "";
  const planId = meta["plan_id"] ?? "mensual";
  const renewalDate = meta["renewal_date"] ?? "";
  const firstChargeAt = meta["first_charge_at"] ?? "";

  if (customerId) {
    try {
      const existingCustomer = await stripe.customers.retrieve(customerId);
      const existingMeta =
        existingCustomer.deleted === true
          ? {}
          : (existingCustomer.metadata ?? {});
      await stripe.customers.update(customerId, {
        metadata: {
          ...existingMeta,
          sepa_cancel_pending: "true",
          sepa_migrated_at: new Date().toISOString(),
          migration_checkout_session_id: session.id,
          ...(subscriptionId
            ? { migration_subscription_id: subscriptionId }
            : {}),
          plan_id: planId,
          renewal_date: renewalDate,
          member_email: memberEmail,
          member_phone: memberPhone,
        },
      });
    } catch (err) {
      console.warn(
        "[DAR_DE_BAJA_RECIBO_SEPA] No se pudo actualizar metadata del customer:",
        err instanceof Error ? err.message : err,
      );
    }
  }

  console.info(
    "[DAR_DE_BAJA_RECIBO_SEPA]",
    JSON.stringify({
      action: "DAR_DE_BAJA_RECIBO_SEPA",
      session: session.id,
      mode: session.mode,
      subscription: subscriptionId ?? "",
      customer: customerId ?? "",
      plan_id: planId,
      renewal_date: renewalDate,
      proration_to_day_1: meta["proration_to_day_1"],
      member_name: memberName,
      member_email: memberEmail,
      member_phone: memberPhone,
      first_charge_at: firstChargeAt,
      needs_invoice: meta["needs_invoice"],
      invoice_name: meta["invoice_name"],
      invoice_tax_id: meta["invoice_tax_id"],
      livemode,
    }),
  );

  const apiKey = process.env.RESEND_API_KEY ?? "";
  const notifyTo =
    process.env.SEPA_NOTIFY_EMAIL ??
    process.env.INVOICE_NOTIFY_EMAIL ??
    "gestion@socialgym.club";
  if (apiKey === "" || notifyTo === "") return;

  const from =
    process.env.WELCOME_EMAIL_FROM ?? "Social Gym <hola@socialgym.club>";
  const subject = `⚠️ DAR DE BAJA RECIBO SEPA · ${memberName} (${planId})`;
  const text = [
    "Un socio ha pasado su cuota de recibo bancario SEPA a pago automático con tarjeta en Stripe.",
    "ACCION NECESARIA: dar de baja su recibo bancario SEPA en Virtuagym / banco antes de su fecha de renovación para evitar doble cobro.",
    "",
    `- Socio: ${memberName}`,
    `- Email: ${memberEmail}`,
    `- Teléfono: ${memberPhone}`,
    `- Plan elegido: ${planId}`,
    `- Fecha de renovación / primer cobro tarjeta: ${renewalDate || firstChargeAt}`,
    `- Prorrateo al día 1: ${meta["proration_to_day_1"] === "true" ? "Sí" : "No"}`,
    `- Cliente Stripe: ${customerId ?? ""}`,
    `- Suscripción Stripe: ${subscriptionId ?? ""}`,
    `- Sesión Checkout: ${session.id}`,
    `- Entorno: ${livemode ? "PRODUCCIÓN (Live)" : "PRUEBA (Test)"}`,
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
      "[DAR_DE_BAJA_RECIBO_SEPA] Email notify failed:",
      err instanceof Error ? err.message : err,
    );
  }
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
          const liveSession = await stripe.checkout.sessions
            .retrieve(session.id)
            .catch(() => session);

          let subscriptionId =
            typeof liveSession.subscription === "string"
              ? liveSession.subscription
              : liveSession.subscription?.id;

          if (liveSession.mode === "setup") {
            const sub = await createMigrationSubscriptionFromSetup(
              stripe,
              liveSession,
            );
            subscriptionId = sub.id;
          }

          if (liveSession.metadata?.["sepa_migration_processed"] !== "1") {
            await markAndNotifySepaCancellation(
              stripe,
              liveSession,
              subscriptionId,
              event.livemode,
            );
            await logPaymentToSheet(
              entryFromCheckoutSession(liveSession, event.livemode),
            );
            try {
              await stripe.checkout.sessions.update(liveSession.id, {
                metadata: {
                  ...(liveSession.metadata ?? {}),
                  sepa_cancel_pending: "true",
                  sepa_migration_processed: "1",
                  ...(subscriptionId
                    ? { migration_subscription_id: subscriptionId }
                    : {}),
                },
              });
            } catch (err) {
              console.warn(
                "[SEPA->tarjeta] Could not persist session metadata:",
                err instanceof Error ? err.message : err,
              );
            }
          }
          break;
        }
        // Antes del alta: aunque falle otra cosa, el cobro queda en la hoja (no bloquea).
        await logPaymentToSheet(
          entryFromCheckoutSession(session, event.livemode),
        );
        await fulfillCheckoutSession(session, event.id);
        break;
      }
      case "invoice.paid": {
        await logPaymentToSheet(
          entryFromInvoice(event.data.object, event.livemode),
        );
        await notifyInvoiceForAnfix(event.data.object);
        await fulfillInvoicePaid(event.data.object, event.id);
        break;
      }
      case "invoice.payment_failed": {
        handleInvoicePaymentFailed(event.data.object);
        break;
      }
      case "customer.subscription.trial_will_end": {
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

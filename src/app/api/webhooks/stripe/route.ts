import { NextResponse } from "next/server";
import type Stripe from "stripe";

import {
  fulfillCheckoutSession,
  fulfillInvoicePaid,
  fulfillSubscriptionDeleted,
  handleInvoicePaymentFailed,
} from "@/lib/fulfillment";
import {
  entryFromCheckoutSession,
  entryFromInvoice,
  logPaymentToSheet,
} from "@/lib/sheet-log";
import { getStripe, stripeConfigured } from "@/lib/stripe";

export const runtime = "nodejs";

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
          // Socio existente que pasa de recibo SEPA a tarjeta: no se crea alta nueva.
          console.info("[SEPA->tarjeta] migración completada", JSON.stringify({
            session: session.id,
            subscription: session.subscription,
            customer: session.customer,
            plan_id: session.metadata["plan_id"],
            member_name: session.metadata["member_name"],
            member_email: session.metadata["member_email"],
            member_phone: session.metadata["member_phone"],
            first_charge_at: session.metadata["first_charge_at"],
            livemode: event.livemode,
          }));
          await logPaymentToSheet(entryFromCheckoutSession(session, event.livemode));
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

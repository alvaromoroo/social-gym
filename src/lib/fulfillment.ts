import type Stripe from "stripe";

import { getProduct } from "@/lib/catalog";
import { sendMetaEvent } from "@/lib/meta-capi";
import { getStripe } from "@/lib/stripe";
import { upsertVirtuagymMember } from "@/lib/virtuagym";

function meta(session: Stripe.Checkout.Session, key: string): string {
  return session.metadata?.[key] ?? "";
}

function customerEmail(session: Stripe.Checkout.Session): string {
  return (
    session.customer_details?.email ??
    session.customer_email ??
    meta(session, "email")
  );
}

function customerName(session: Stripe.Checkout.Session): string {
  return session.customer_details?.name ?? meta(session, "name");
}

function customerPhone(session: Stripe.Checkout.Session): string {
  return session.customer_details?.phone ?? meta(session, "phone");
}

function splitName(name: string): { firstName?: string; lastName?: string } {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return {};
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" ") || undefined,
  };
}

/**
 * Fulfils a paid Checkout Session: Virtuagym for gym products, Meta Purchase
 * for every product. Safe to call twice — Stripe metadata records completion.
 */
export async function fulfillCheckoutSession(
  session: Stripe.Checkout.Session,
): Promise<void> {
  if (session.payment_status !== "paid" && session.status !== "complete") {
    return;
  }

  const stripe = getStripe();
  if (meta(session, "fulfilled") === "1") return;

  const productId = meta(session, "productId");
  const product = getProduct(productId);
  const email = customerEmail(session);
  const name = customerName(session);
  const phone = customerPhone(session);
  const eventId = meta(session, "eventId") || session.id;
  const value =
    typeof session.amount_total === "number" ? session.amount_total / 100 : 0;

  if (
    product !== undefined &&
    (product.type === "gym_pass" || product.type === "membership") &&
    email !== ""
  ) {
    const customerId =
      typeof session.customer === "string"
        ? session.customer
        : (session.customer?.id ?? session.id);
    await upsertVirtuagymMember({
      email,
      name,
      phone,
      externalId: customerId,
    });
  }

  const names = splitName(name);
  await sendMetaEvent({
    eventName: "Purchase",
    eventId,
    eventSourceUrl: `${process.env.NEXT_PUBLIC_SITE_URL ?? "https://socialgym.club"}/gracias`,
    user: {
      email: email || undefined,
      phone: phone || undefined,
      firstName: names.firstName,
      lastName: names.lastName,
      fbp: meta(session, "fbp") || undefined,
      fbc: meta(session, "fbc") || undefined,
    },
    custom: {
      currency: "EUR",
      value,
      content_name: product?.name ?? productId,
      content_ids: productId === "" ? undefined : [productId],
      content_type: "product",
    },
  });

  await stripe.checkout.sessions.update(session.id, {
    metadata: { ...session.metadata, fulfilled: "1" },
  });
}

export async function fulfillInvoicePaid(
  invoice: Stripe.Invoice,
): Promise<void> {
  if (invoice.billing_reason !== "subscription_cycle") return;

  const email = invoice.customer_email ?? "";
  const parentSubscription = invoice.parent?.subscription_details?.subscription;
  const subscriptionId =
    typeof parentSubscription === "string"
      ? parentSubscription
      : parentSubscription?.id;

  if (email !== "") {
    await upsertVirtuagymMember({
      email,
      name: invoice.customer_name ?? undefined,
      phone: invoice.customer_phone ?? undefined,
      externalId:
        typeof invoice.customer === "string"
          ? invoice.customer
          : (invoice.customer?.id ?? invoice.id),
    });
  }

  const value =
    typeof invoice.amount_paid === "number" ? invoice.amount_paid / 100 : 0;

  await sendMetaEvent({
    eventName: "Purchase",
    eventId: `invoice-${invoice.id}`,
    user: {
      email: email || undefined,
      phone: invoice.customer_phone ?? undefined,
    },
    custom: {
      currency: "EUR",
      value,
      content_name: subscriptionId ?? "membership-renewal",
      content_type: "product",
    },
  });
}

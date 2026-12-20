import type Stripe from "stripe";

import { getProduct } from "@/lib/catalog";
import {
  saveCoachToken,
  triggerMonthlyPlanBySubscription,
} from "@/lib/coach-store";
import { createCoachToken } from "@/lib/coach-token";
import { sendMetaEvent } from "@/lib/meta-capi";
import { getStripe } from "@/lib/stripe";
import {
  assignVirtuagymMembership,
  endVirtuagymMembership,
  findVirtuagymMemberId,
  membershipAssignmentEnabled,
  upsertVirtuagymMember,
} from "@/lib/virtuagym";

function today(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(
    new Date(),
  );
}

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
 * Fulfils a paid Checkout Session: Virtuagym for gym products, Telegram
 * activation token for Coach Online, and Meta Purchase for every product.
 * Safe to call twice — Stripe metadata records completion.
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
    typeof session.amount_total === "number" && session.amount_total > 0
      ? session.amount_total / 100
      : (product?.firstCycleCents ?? 0) / 100;
  const customerId =
    typeof session.customer === "string"
      ? session.customer
      : (session.customer?.id ?? session.id);

  if (
    product !== undefined &&
    (product.type === "gym_pass" || product.type === "membership") &&
    email !== ""
  ) {
    // Throws on failure so the webhook answers 500 and Stripe retries.
    const member = await upsertVirtuagymMember({
      email,
      name,
      phone,
      externalId: customerId,
    });
    const membershipId = product.virtuagymMembershipId;
    if (
      !member.skipped &&
      member.memberId !== undefined &&
      membershipId !== undefined &&
      membershipAssignmentEnabled() &&
      meta(session, "vgAssigned") !== "1"
    ) {
      await assignVirtuagymMembership({
        memberId: member.memberId,
        membershipId,
        startDate: today(),
        reference: session.id,
      });
      // Persist right away so a retry never grants the pass twice.
      await stripe.checkout.sessions.update(session.id, {
        metadata: { ...session.metadata, vgAssigned: "1" },
      });
      session.metadata = { ...session.metadata, vgAssigned: "1" };
    } else if (!member.skipped && !membershipAssignmentEnabled()) {
      console.warn(
        "Virtuagym membership NOT assigned (VIRTUAGYM_ASSIGN_ENABLED!=1): assign manually",
        session.id,
        product.id,
      );
    }
  }

  if (product?.id === "coach-online") {
    try {
      const token = createCoachToken(session.id);
      const subscriptionId =
        typeof session.subscription === "string"
          ? session.subscription
          : (session.subscription?.id ?? "");
      await saveCoachToken({
        token,
        sessionId: session.id,
        customerId,
        subscriptionId,
        name,
        email,
        createdAt: new Date().toISOString(),
      });
    } catch (error) {
      console.error("Failed storing coach token on fulfillment", error);
    }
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
  const subscriptionMeta = invoice.parent?.subscription_details?.metadata;
  const subscriptionId =
    typeof parentSubscription === "string"
      ? parentSubscription
      : parentSubscription?.id;

  const isCoachSubscription =
    subscriptionMeta?.["productId"] === "coach-online" ||
    subscriptionMeta?.["productType"] === "coach";

  const customerId =
    typeof invoice.customer === "string"
      ? invoice.customer
      : (invoice.customer?.id ?? "");

  if (isCoachSubscription) {
    try {
      await triggerMonthlyPlanBySubscription(subscriptionId ?? "", customerId);
    } catch (error) {
      console.error("Monthly coach plan renewal failed", error);
    }
  } else if (email !== "") {
    const member = await upsertVirtuagymMember({
      email,
      name: invoice.customer_name ?? undefined,
      phone: invoice.customer_phone ?? undefined,
      externalId: customerId || invoice.id,
    });
    const membershipId = getProduct(
      subscriptionMeta?.["productId"] ?? "",
    )?.virtuagymMembershipId;
    if (
      !member.skipped &&
      member.memberId !== undefined &&
      membershipId !== undefined &&
      membershipAssignmentEnabled() &&
      invoice.metadata?.["vgExtended"] !== "1"
    ) {
      await assignVirtuagymMembership({
        memberId: member.memberId,
        membershipId,
        startDate: today(),
        reference: invoice.id,
      });
      await getStripe().invoices.update(invoice.id, {
        metadata: { ...invoice.metadata, vgExtended: "1" },
      });
    }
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

async function subscriptionEmail(
  subscription: Stripe.Subscription,
): Promise<string> {
  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;
  const customer = await getStripe().customers.retrieve(customerId);
  return customer.deleted === true ? "" : (customer.email ?? "");
}

/** Subscription cancelled: stop the Virtuagym membership from renewing. */
export async function fulfillSubscriptionDeleted(
  subscription: Stripe.Subscription,
): Promise<void> {
  const product = getProduct(subscription.metadata["productId"] ?? "");
  if (product?.virtuagymMembershipId === undefined) return;
  if (!membershipAssignmentEnabled()) {
    console.warn(
      "Subscription deleted; end Virtuagym membership manually",
      subscription.id,
    );
    return;
  }
  const email = await subscriptionEmail(subscription);
  if (email === "") return;
  const memberId = await findVirtuagymMemberId(email);
  if (memberId === undefined) return;
  await endVirtuagymMembership({ memberId, endDate: today() });
}

/** Failed renewal: nothing is extended (we only extend on invoice.paid). */
export function handleInvoicePaymentFailed(invoice: Stripe.Invoice): void {
  console.warn("Renewal payment failed; membership not extended", invoice.id);
}

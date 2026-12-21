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

function meta(
  metadata: Stripe.Metadata | null | undefined,
  key: string,
): string {
  return metadata?.[key] ?? "";
}

function customerEmail(session: Stripe.Checkout.Session): string {
  return (
    session.customer_details?.email ??
    session.customer_email ??
    meta(session.metadata, "email")
  );
}

function customerName(session: Stripe.Checkout.Session): string {
  return session.customer_details?.name ?? meta(session.metadata, "name");
}

function customerPhone(session: Stripe.Checkout.Session): string {
  return session.customer_details?.phone ?? meta(session.metadata, "phone");
}

function splitName(name: string): { firstName?: string; lastName?: string } {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return {};
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(" ") || undefined,
  };
}

async function persistSessionMeta(
  stripe: Stripe,
  session: Stripe.Checkout.Session,
  patch: Record<string, string>,
): Promise<void> {
  const next: Stripe.Metadata = { ...(session.metadata ?? {}), ...patch };
  session.metadata = next;
  try {
    await stripe.checkout.sessions.update(session.id, { metadata: next });
  } catch (err) {
    console.warn(
      "[fulfillment] Could not update checkout session metadata:",
      session.id,
      err instanceof Error ? err.message : err,
    );
  }
}

async function persistInvoiceMeta(
  stripe: Stripe,
  invoice: Stripe.Invoice,
  patch: Record<string, string>,
): Promise<void> {
  const next: Stripe.Metadata = { ...(invoice.metadata ?? {}), ...patch };
  invoice.metadata = next;
  try {
    await stripe.invoices.update(invoice.id, { metadata: next });
  } catch (err) {
    console.warn(
      "[fulfillment] Could not update invoice metadata:",
      invoice.id,
      err instanceof Error ? err.message : err,
    );
  }
}

/**
 * Fulfils a paid Checkout Session: Virtuagym for gym products, Telegram
 * activation token for Coach Online, and Meta Purchase for every product.
 *
 * Persistent idempotency: always retrieves the live Checkout Session from
 * Stripe before acting (webhook retries resend the stale event snapshot),
 * and persists step-by-step markers in Stripe metadata so no step repeats.
 */
export async function fulfillCheckoutSession(
  webhookSession: Stripe.Checkout.Session,
  stripeEventId?: string,
): Promise<void> {
  if (
    webhookSession.payment_status !== "paid" &&
    webhookSession.status !== "complete"
  ) {
    return;
  }

  const stripe = getStripe();
  // Retrieve live session so retries see persisted metadata, not the stale event snapshot.
  const session = await stripe.checkout.sessions
    .retrieve(webhookSession.id)
    .catch(() => webhookSession);

  if (meta(session.metadata, "fulfilled") === "1") {
    return;
  }

  const productId = meta(session.metadata, "productId");
  const product = getProduct(productId);
  const email = customerEmail(session);
  const name = customerName(session);
  const phone = customerPhone(session);
  const eventId = meta(session.metadata, "eventId") || session.id;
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
    let memberId: number | undefined;
    let skipped = false;

    if (meta(session.metadata, "vgMemberSynced") === "1") {
      const savedId = Number(meta(session.metadata, "vgMemberId"));
      memberId = Number.isFinite(savedId) && savedId > 0 ? savedId : undefined;
    } else {
      const member = await upsertVirtuagymMember({
        email,
        name,
        phone,
        externalId: customerId,
      });
      skipped = member.skipped;
      memberId = member.memberId;
      if (!skipped && memberId !== undefined) {
        await persistSessionMeta(stripe, session, {
          vgMemberSynced: "1",
          vgMemberId: String(memberId),
        });
      }
    }

    const membershipId = product.virtuagymMembershipId;
    if (
      !skipped &&
      memberId !== undefined &&
      membershipId !== undefined &&
      membershipAssignmentEnabled() &&
      meta(session.metadata, "vgAssigned") !== "1"
    ) {
      try {
        await assignVirtuagymMembership({
          memberId,
          membershipId,
          startDate: today(),
          reference: session.id,
        });
        await persistSessionMeta(stripe, session, {
          vgAssigned: "1",
          vgAssignStatus: "assigned",
        });
      } catch (assignErr) {
        // Log clearly and mark manual_required instead of throwing infinite 3-day Stripe retries
        // on an already-paid order whose member record is already synced.
        console.error(
          "[VIRTUAGYM_ASSIGN_FAILED] Pago completado pero falló asignación de membresía; asignar a mano:",
          JSON.stringify({
            sessionId: session.id,
            memberId,
            membershipId,
            productId: product.id,
            email,
            error:
              assignErr instanceof Error ? assignErr.message : String(assignErr),
          }),
        );
        await persistSessionMeta(stripe, session, {
          vgAssignStatus: "manual_required",
        });
      }
    } else if (!skipped && !membershipAssignmentEnabled()) {
      console.warn(
        "Virtuagym membership NOT assigned (VIRTUAGYM_ASSIGN_ENABLED!=1): assign manually",
        session.id,
        product.id,
      );
      if (meta(session.metadata, "vgAssignStatus") === "") {
        await persistSessionMeta(stripe, session, {
          vgAssignStatus: "manual_disabled",
        });
      }
    }
  }

  if (
    product?.id === "coach-online" &&
    meta(session.metadata, "coachTokenSaved") !== "1"
  ) {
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
      await persistSessionMeta(stripe, session, { coachTokenSaved: "1" });
    } catch (error) {
      console.error("Failed storing coach token on fulfillment", error);
    }
  }

  if (meta(session.metadata, "metaSent") !== "1") {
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
        fbp: meta(session.metadata, "fbp") || undefined,
        fbc: meta(session.metadata, "fbc") || undefined,
      },
      custom: {
        currency: "EUR",
        value,
        content_name: product?.name ?? productId,
        content_ids: productId === "" ? undefined : [productId],
        content_type: "product",
      },
    });
    await persistSessionMeta(stripe, session, { metaSent: "1" });
  }

  await persistSessionMeta(stripe, session, {
    fulfilled: "1",
    fulfilled_event_id: stripeEventId ?? session.id,
  });
}

export async function fulfillInvoicePaid(
  webhookInvoice: Stripe.Invoice,
  stripeEventId?: string,
): Promise<void> {
  if (webhookInvoice.billing_reason !== "subscription_cycle") return;

  const stripe = getStripe();
  const invoice = await stripe.invoices
    .retrieve(webhookInvoice.id)
    .catch(() => webhookInvoice);

  if (meta(invoice.metadata, "fulfilled") === "1") {
    return;
  }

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
    if (meta(invoice.metadata, "coachRenewed") !== "1") {
      try {
        await triggerMonthlyPlanBySubscription(subscriptionId ?? "", customerId);
        await persistInvoiceMeta(stripe, invoice, { coachRenewed: "1" });
      } catch (error) {
        console.error("Monthly coach plan renewal failed", error);
      }
    }
  } else if (email !== "") {
    let memberId: number | undefined;
    let skipped = false;

    if (meta(invoice.metadata, "vgMemberSynced") === "1") {
      const savedId = Number(meta(invoice.metadata, "vgMemberId"));
      memberId = Number.isFinite(savedId) && savedId > 0 ? savedId : undefined;
    } else {
      const member = await upsertVirtuagymMember({
        email,
        name: invoice.customer_name ?? undefined,
        phone: invoice.customer_phone ?? undefined,
        externalId: customerId || invoice.id,
      });
      skipped = member.skipped;
      memberId = member.memberId;
      if (!skipped && memberId !== undefined) {
        await persistInvoiceMeta(stripe, invoice, {
          vgMemberSynced: "1",
          vgMemberId: String(memberId),
        });
      }
    }

    const membershipId = getProduct(
      subscriptionMeta?.["productId"] ?? "",
    )?.virtuagymMembershipId;
    if (
      !skipped &&
      memberId !== undefined &&
      membershipId !== undefined &&
      membershipAssignmentEnabled() &&
      meta(invoice.metadata, "vgExtended") !== "1"
    ) {
      try {
        await assignVirtuagymMembership({
          memberId,
          membershipId,
          startDate: today(),
          reference: invoice.id,
        });
        await persistInvoiceMeta(stripe, invoice, {
          vgExtended: "1",
          vgAssignStatus: "assigned",
        });
      } catch (assignErr) {
        console.error(
          "[VIRTUAGYM_ASSIGN_FAILED] Renovación pagada pero falló extensión de membresía; revisar a mano:",
          JSON.stringify({
            invoiceId: invoice.id,
            memberId,
            membershipId,
            email,
            error:
              assignErr instanceof Error ? assignErr.message : String(assignErr),
          }),
        );
        await persistInvoiceMeta(stripe, invoice, {
          vgAssignStatus: "manual_required",
        });
      }
    }
  }

  if (meta(invoice.metadata, "metaSent") !== "1") {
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
    await persistInvoiceMeta(stripe, invoice, { metaSent: "1" });
  }

  await persistInvoiceMeta(stripe, invoice, {
    fulfilled: "1",
    fulfilled_event_id: stripeEventId ?? invoice.id,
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

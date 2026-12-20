import {
  getCoachToken,
  isSubscriptionActive,
  type CoachMemberRecord,
} from "./coach-store";
import { verifyCoachToken } from "./coach-token";
import { getStripe, stripeConfigured } from "./stripe";

/** Fields of a member that come from the validated purchase. */
export type PurchaseFields = Pick<
  CoachMemberRecord,
  | "sessionId"
  | "customerId"
  | "subscriptionId"
  | "name"
  | "email"
  | "isTest"
>;

export type PurchaseResult =
  | { ok: true; fields: PurchaseFields }
  | { ok: false; error: string; status: number };

const TOKEN_ID_PATTERN = /^sg_([a-f0-9]{24})_[a-f0-9]{24}$/;

export function tokenIdOf(token: string): string | null {
  const match = TOKEN_ID_PATTERN.exec(token.trim());
  return match?.[1] ?? null;
}

/**
 * Validates the signed token issued after payment (HMAC + token record +
 * paid Stripe Checkout session for coach-online + active subscription).
 * With COACH_WEB_TEST_MODE=1 (preview/local only) a valid HMAC is enough.
 */
export async function validateCoachPurchase(
  token: string,
): Promise<PurchaseResult> {
  if (tokenIdOf(token) === null || !verifyCoachToken(token)) {
    return { ok: false, error: "Enlace no válido", status: 401 };
  }

  if (process.env.COACH_WEB_TEST_MODE === "1") {
    return {
      ok: true,
      fields: {
        sessionId: "test",
        customerId: "test",
        subscriptionId: "test",
        name: "Alumno de prueba",
        email: "",
        isTest: true,
      },
    };
  }

  const tokenRecord = await getCoachToken(token).catch(() => null);
  if (tokenRecord === null || !stripeConfigured()) {
    return {
      ok: false,
      error:
        "No hemos podido localizar tu suscripción todavía. Espera unos segundos y vuelve a pulsar el botón de la página de confirmación.",
      status: 404,
    };
  }

  try {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(
      tokenRecord.sessionId,
    );
    const paid =
      session.payment_status === "paid" || session.status === "complete";
    const productId = session.metadata?.["productId"] ?? "";
    const subscriptionId =
      typeof session.subscription === "string"
        ? session.subscription
        : (session.subscription?.id ?? tokenRecord.subscriptionId);
    const subActive =
      subscriptionId !== ""
        ? await isSubscriptionActive(subscriptionId)
        : false;
    if (!paid || productId !== "coach-online" || !subActive) {
      return { ok: false, error: "Suscripción inactiva", status: 402 };
    }
    return {
      ok: true,
      fields: {
        sessionId: session.id,
        customerId:
          typeof session.customer === "string"
            ? session.customer
            : (session.customer?.id ?? tokenRecord.customerId),
        subscriptionId,
        name:
          session.customer_details?.name ??
          (tokenRecord.name !== "" ? tokenRecord.name : ""),
        email:
          session.customer_details?.email ??
          session.customer_email ??
          tokenRecord.email,
      },
    };
  } catch (error) {
    console.error("Coach purchase validation failed", error);
    return {
      ok: false,
      error: "No se ha podido verificar tu acceso",
      status: 500,
    };
  }
}

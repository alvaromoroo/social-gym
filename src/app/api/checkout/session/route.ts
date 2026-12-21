import { NextResponse } from "next/server";

import {
  eurosFromCents,
  getProduct,
  isUpsellEligible,
  UPSELL_WINDOW_DAYS,
} from "@/lib/catalog";
import { saveCoachToken } from "@/lib/coach-store";
import { coachWhatsAppLink } from "@/lib/coach-whatsapp";
import { createCoachToken } from "@/lib/coach-token";
import { downloadsForProduct } from "@/lib/digital-files";
import { getStripe, stripeConfigured } from "@/lib/stripe";

export const runtime = "nodejs";

export async function GET(request: Request): Promise<NextResponse> {
  const sessionId = new URL(request.url).searchParams.get("session_id") ?? "";
  if (sessionId === "" || !sessionId.startsWith("cs_")) {
    return NextResponse.json({ error: "Sesión no válida" }, { status: 400 });
  }

  if (!stripeConfigured()) {
    return NextResponse.json(
      { error: "Stripe no está configurado", preview: true },
      { status: 503 },
    );
  }

  try {
    const stripe = getStripe();
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    const paid =
      session.payment_status === "paid" || session.status === "complete";

    if (!paid) {
      return NextResponse.json(
        { error: "El pago aún no está confirmado", paid: false },
        { status: 402 },
      );
    }

    const productId = session.metadata?.["productId"] ?? "";
    const product = getProduct(productId);
    const createdMs = session.created * 1000;
    const ageDays = (Date.now() - createdMs) / 86_400_000;
    const upsellEligible =
      product !== undefined &&
      isUpsellEligible(product) &&
      ageDays <= UPSELL_WINDOW_DAYS;

    const downloads =
      product !== undefined && (product.downloads?.length ?? 0) > 0
        ? downloadsForProduct(product.id).map((file) => ({
            id: file.id,
            label: file.label,
            href: `/api/downloads?session_id=${encodeURIComponent(sessionId)}&file=${encodeURIComponent(file.id)}`,
          }))
        : [];

    const customerId =
      typeof session.customer === "string"
        ? session.customer
        : (session.customer?.id ?? "");
    const subscriptionId =
      typeof session.subscription === "string"
        ? session.subscription
        : (session.subscription?.id ?? "");
    const email = session.customer_details?.email ?? session.customer_email ?? "";
    const name = session.customer_details?.name ?? session.metadata?.["name"] ?? "";

    let coachWhatsAppUrl = "";
    if (product?.id === "coach-online") {
      try {
        const token = createCoachToken(session.id);
        await saveCoachToken({
          token,
          sessionId: session.id,
          customerId,
          subscriptionId,
          name,
          email,
          createdAt: new Date().toISOString(),
        }).catch((err: unknown) => {
          console.warn("Could not persist coach token in Blobs", err);
        });
        coachWhatsAppUrl = coachWhatsAppLink(token);
      } catch (err) {
        console.error("Failed generating coach link", err);
      }
    }

    return NextResponse.json({
      paid: true,
      sessionId: session.id,
      productId,
      productName: product?.name ?? productId,
      productType: product?.type ?? session.metadata?.["productType"] ?? "",
      amountTotal:
        typeof session.amount_total === "number" && session.amount_total > 0
          ? eurosFromCents(session.amount_total)
          : product
            ? eurosFromCents(product.amountCents)
            : 0,
      currency: "EUR",
      name,
      email,
      customerId,
      memberGoal: session.metadata?.["member_goal"] ?? "",
      firstVisitPromo: session.metadata?.["first_visit_promo"] === "true",
      upsellEligible,
      upsellCredit:
        upsellEligible && typeof session.amount_total === "number"
          ? eurosFromCents(session.amount_total)
          : 0,
      downloads,
      digitalUnlocked: downloads.length > 0,
      coachWhatsAppUrl: coachWhatsAppUrl || undefined,
    });
  } catch (error) {
    console.error("Session lookup failed", error);
    return NextResponse.json(
      { error: "No se ha podido verificar el pago" },
      { status: 404 },
    );
  }
}

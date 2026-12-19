import { NextResponse } from "next/server";

import { getStripe, siteOrigin, stripeConfigured } from "@/lib/stripe";

export const runtime = "nodejs";

interface PortalBody {
  email?: string;
  customerId?: string;
  sessionId?: string;
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!stripeConfigured()) {
    return NextResponse.json(
      {
        error:
          "El portal de facturación aún no está activo en esta vista previa.",
        preview: true,
      },
      { status: 503 },
    );
  }

  let body: PortalBody;
  try {
    body = (await request.json()) as PortalBody;
  } catch {
    return NextResponse.json({ error: "JSON no válido" }, { status: 400 });
  }

  const stripe = getStripe();
  let customerId = body.customerId ?? "";

  try {
    if (customerId === "" && body.sessionId) {
      const session = await stripe.checkout.sessions.retrieve(body.sessionId);
      customerId =
        typeof session.customer === "string"
          ? session.customer
          : (session.customer?.id ?? "");
    }

    if (customerId === "" && body.email) {
      const customers = await stripe.customers.list({
        email: body.email,
        limit: 1,
      });
      customerId = customers.data[0]?.id ?? "";
    }

    if (customerId === "") {
      return NextResponse.json(
        { error: "No encontramos una suscripción con esos datos." },
        { status: 404 },
      );
    }

    const portal = await stripe.billingPortal.sessions.create({
      customer: customerId,
      return_url: `${siteOrigin()}/membresias`,
    });

    return NextResponse.json({ url: portal.url });
  } catch (error) {
    console.error("Billing portal failed", error);
    return NextResponse.json(
      { error: "No se ha podido abrir el portal de facturación." },
      { status: 502 },
    );
  }
}

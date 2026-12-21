import { NextResponse } from "next/server";
import type Stripe from "stripe";

import { getStripe, siteOrigin, stripeConfigured } from "@/lib/stripe";

export const runtime = "nodejs";

interface PortalBody {
  email?: string;
  phoneLast4?: string;
  sessionId?: string;
}

function digitsOnly(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "");
}

function customerMatchesPhoneLast4(
  customer: Stripe.Customer,
  last4: string,
): boolean {
  const candidates = [
    customer.phone,
    customer.metadata?.["member_phone"],
    customer.metadata?.["phone"],
  ];
  return candidates.some((c) => {
    const digits = digitsOnly(c);
    return digits.length >= 4 && digits.slice(-4) === last4;
  });
}

async function sendPortalLinkEmail(
  to: string,
  portalUrl: string,
): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY ?? "";
  if (apiKey === "") return false;
  const from =
    process.env.WELCOME_EMAIL_FROM ?? "Social Gym <hola@socialgym.club>";
  const subject = "Tu enlace seguro al portal de socio · Social Gym";
  const text = [
    "Has solicitado acceso a tu portal de facturación de Social Gym.",
    "",
    "Abre este enlace seguro para gestionar tu tarjeta, descargar recibos o cambiar tu cuota:",
    portalUrl,
    "",
    "Si no has solicitado este acceso, puedes ignorar este correo.",
  ].join("\n");

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, text }),
      signal: AbortSignal.timeout(6000),
    });
    return res.ok;
  } catch (err) {
    console.warn(
      "[portal] Resend email failed:",
      err instanceof Error ? err.message : err,
    );
    return false;
  }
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
  const returnUrl = `${siteOrigin()}/empezar`;

  try {
    // Flujo 1: Acceso inmediato tras completar el checkout (/gracias) mediante sessionId opaco de Stripe.
    if (body.sessionId && body.sessionId.trim() !== "") {
      const session = await stripe.checkout.sessions.retrieve(
        body.sessionId.trim(),
      );
      if (session.status !== "complete" && session.payment_status !== "paid") {
        return NextResponse.json(
          { error: "No hemos podido verificar tu sesión de pago." },
          { status: 403 },
        );
      }
      const customerId =
        typeof session.customer === "string"
          ? session.customer
          : (session.customer?.id ?? "");
      if (customerId === "") {
        return NextResponse.json(
          { error: "No encontramos una suscripción asociada a esta sesión." },
          { status: 404 },
        );
      }
      const portal = await stripe.billingPortal.sessions.create({
        customer: customerId,
        return_url: returnUrl,
      });
      return NextResponse.json({ url: portal.url });
    }

    // Flujo 2: Acceso desde «Ya eres socio» — exige correo + últimos 4 dígitos del teléfono.
    const email = (body.email ?? "").trim().toLowerCase();
    const phoneLast4 = digitsOnly(body.phoneLast4).slice(-4);
    if (
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
      phoneLast4.length !== 4
    ) {
      return NextResponse.json(
        {
          error:
            "Introduce tu correo y los últimos 4 dígitos del teléfono con el que te diste de alta.",
        },
        { status: 400 },
      );
    }

    const customers = await stripe.customers.list({
      email,
      limit: 5,
    });
    const verifiedCustomer = customers.data.find((c) =>
      customerMatchesPhoneLast4(c, phoneLast4),
    );

    if (!verifiedCustomer) {
      return NextResponse.json(
        {
          error:
            "No hemos podido verificar esos datos. Comprueba el correo y los últimos 4 dígitos de tu teléfono, o escríbenos por WhatsApp.",
        },
        { status: 403 },
      );
    }

    const portal = await stripe.billingPortal.sessions.create({
      customer: verifiedCustomer.id,
      return_url: returnUrl,
    });

    // Si hay email saliente (Resend) configurado, enviamos el enlace al correo verificado en lugar de devolverlo.
    if ((process.env.RESEND_API_KEY ?? "") !== "") {
      const sent = await sendPortalLinkEmail(email, portal.url);
      if (sent) {
        return NextResponse.json({
          sent: true,
          message:
            "Te hemos enviado un enlace seguro a tu correo para abrir el portal de socio.",
        });
      }
    }

    return NextResponse.json({ url: portal.url });
  } catch (error) {
    console.error("Billing portal failed", error);
    return NextResponse.json(
      { error: "No se ha podido abrir el portal de facturación." },
      { status: 502 },
    );
  }
}

import { NextResponse } from "next/server";
import type Stripe from "stripe";

import { getProduct } from "@/lib/catalog";
import {
  calculateMonthlyProration,
  firstOfNextMonthYmd,
  formatSpanishDayMonth,
  isMigrationPlanId,
  isValidRenewalYmd,
  madridMorningUnix,
} from "@/lib/migration";
import { getStripe, siteOrigin, stripeConfigured } from "@/lib/stripe";

export const runtime = "nodejs";

interface Body {
  planId?: string;
  name?: string;
  email?: string;
  phone?: string;
  locale?: string;
  renewalDate?: string;
  needsInvoice?: boolean;
  invoiceName?: string;
  invoiceTaxId?: string;
  invoiceAddress?: string;
  invoicePostalCode?: string;
  invoiceCity?: string;
}

const clip = (v: string | undefined, max = 200) => (v ?? "").trim().slice(0, max);

const formatEur = (cents: number) =>
  (cents / 100).toLocaleString("es-ES", {
    minimumFractionDigits: cents % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }) + " €";

async function upsertMigrationCustomer(
  stripe: Stripe,
  input: {
    name: string;
    email: string;
    phone: string;
    needsInvoice: boolean;
    invoiceName: string;
    invoiceTaxId: string;
    invoiceAddress: string;
    invoicePostalCode: string;
    invoiceCity: string;
  },
): Promise<Stripe.Customer> {
  const existingList = await stripe.customers.list({
    email: input.email,
    limit: 1,
  });
  const existing = existingList.data[0];

  const invoiceMeta: Record<string, string> = input.needsInvoice
    ? {
        needs_invoice: "true",
        invoice_name: input.invoiceName,
        invoice_tax_id: input.invoiceTaxId,
        invoice_address: input.invoiceAddress,
        invoice_postal_code: input.invoicePostalCode,
        invoice_city: input.invoiceCity,
      }
    : {
        needs_invoice: "false",
      };

  const customerParams: Stripe.CustomerCreateParams = {
    email: input.email,
    name: input.needsInvoice && input.invoiceName ? input.invoiceName : input.name,
    phone: input.phone,
    metadata: {
      ...(existing?.metadata ?? {}),
      member_name: input.name,
      migration_from_sepa: "true",
      ...invoiceMeta,
    },
    ...(input.needsInvoice
      ? {
          address: {
            line1: input.invoiceAddress,
            postal_code: input.invoicePostalCode,
            city: input.invoiceCity,
            country: "ES",
          },
        }
      : {}),
  };

  const customer = existing
    ? await stripe.customers.update(existing.id, customerParams)
    : await stripe.customers.create(customerParams);

  if (input.needsInvoice && input.invoiceTaxId) {
    const cleanTaxId = input.invoiceTaxId.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    if (cleanTaxId.length >= 8) {
      try {
        const existingTaxIds = await stripe.customers.listTaxIds(customer.id, {
          limit: 10,
        });
        const alreadyPresent = existingTaxIds.data.some(
          (t) => t.value.replace(/[^A-Za-z0-9]/g, "").toUpperCase() === cleanTaxId,
        );
        if (!alreadyPresent) {
          const isEuVat = cleanTaxId.startsWith("ES") && cleanTaxId.length >= 11;
          await stripe.customers.createTaxId(customer.id, {
            type: isEuVat ? "eu_vat" : "es_cif",
            value: cleanTaxId,
          });
        }
      } catch (err) {
        // Nunca bloqueamos el pago por un formato de NIF/NIE especial; queda guardado en metadata.
        console.warn(
          "[SEPA->tarjeta] No se pudo añadir tax_id en Stripe (guardado en metadata):",
          err instanceof Error ? err.message : err,
        );
      }
    }
  }

  return customer;
}

export async function POST(request: Request): Promise<NextResponse> {
  if (!stripeConfigured()) {
    return NextResponse.json(
      {
        error:
          "El pago con tarjeta aún no está activo. Escríbenos por WhatsApp y te ayudamos.",
      },
      { status: 503 },
    );
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "JSON no válido" }, { status: 400 });
  }

  const planId = body.planId ?? "";
  if (!isMigrationPlanId(planId)) {
    return NextResponse.json({ error: "Cuota no válida" }, { status: 400 });
  }
  const product = getProduct(planId);
  if (product?.interval === undefined) {
    return NextResponse.json({ error: "Cuota no válida" }, { status: 400 });
  }

  const name = clip(body.name);
  const email = clip(body.email).toLowerCase();
  const phone = clip(body.phone, 40);
  if (
    name.length < 3 ||
    !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ||
    phone.replace(/\D/g, "").length < 9
  ) {
    return NextResponse.json(
      { error: "Revisa tu nombre, email y teléfono." },
      { status: 400 },
    );
  }

  const requestedDate = clip(body.renewalDate, 10);
  const renewalYmd =
    requestedDate !== "" ? requestedDate : firstOfNextMonthYmd();
  if (!isValidRenewalYmd(renewalYmd)) {
    return NextResponse.json(
      {
        error:
          "Elige una fecha de renovación válida a partir de mañana y dentro de los próximos 12 meses.",
      },
      { status: 400 },
    );
  }

  const needsInvoice = body.needsInvoice === true;
  const invoiceName = clip(body.invoiceName, 160);
  const invoiceTaxId = clip(body.invoiceTaxId, 30).toUpperCase();
  const invoiceAddress = clip(body.invoiceAddress, 200);
  const invoicePostalCode = clip(body.invoicePostalCode, 16);
  const invoiceCity = clip(body.invoiceCity, 100);

  if (needsInvoice) {
    if (
      invoiceName.length < 2 ||
      invoiceTaxId.length < 7 ||
      invoiceAddress.length < 4 ||
      invoicePostalCode.length < 4 ||
      invoiceCity.length < 2
    ) {
      return NextResponse.json(
        {
          error:
            "Completa todos tus datos fiscales (nombre/razón social, NIF/CIF, dirección, código postal y ciudad).",
        },
        { status: 400 },
      );
    }
  }

  const en = body.locale === "en";
  const path = en ? "/en/card" : "/tarjeta";
  const trialEnd = madridMorningUnix(renewalYmd);
  const proration = calculateMonthlyProration(renewalYmd, product.amountCents);
  const needsProration = planId === "mensual" && !proration.isFirstOfMonth;

  // Sin productId: el socio ya existe en el sistema, no se crea un alta nueva.
  const metadata: Record<string, string> = {
    migration_from_sepa: "true",
    member_name: name,
    member_email: email,
    member_phone: phone,
    plan_id: planId,
    renewal_date: renewalYmd,
    first_charge_at: new Date(trialEnd * 1000).toISOString(),
    proration_to_day_1: needsProration ? "true" : "false",
    needs_invoice: needsInvoice ? "true" : "false",
    ...(needsProration
      ? {
          prorated_cents_estimate: String(proration.proratedCents),
          next_first_date: proration.nextFirstYmd,
        }
      : {}),
    ...(needsInvoice
      ? {
          invoice_name: invoiceName,
          invoice_tax_id: invoiceTaxId,
          invoice_address: invoiceAddress,
          invoice_postal_code: invoicePostalCode,
          invoice_city: invoiceCity,
        }
      : {}),
  };

  const stripe = getStripe();
  const customer = await upsertMigrationCustomer(stripe, {
    name,
    email,
    phone,
    needsInvoice,
    invoiceName,
    invoiceTaxId,
    invoiceAddress,
    invoicePostalCode,
    invoiceCity,
  });

  const origin = siteOrigin();
  const renewalLabel = formatSpanishDayMonth(renewalYmd);

  // Caso A: Plan mensual con renovación en día != 1 -> Checkout mode="setup"
  // y en el webhook creamos la suscripción con trial_end + billing_cycle_anchor_config { day_of_month: 1 }
  // + proration_behavior: "create_prorations" (Stripe Checkout no permite combinar ambos parámetros).
  if (needsProration) {
    const nextFirstLabel = formatSpanishDayMonth(proration.nextFirstYmd);
    const proratedLabel = formatEur(proration.proratedCents);
    const session = await stripe.checkout.sessions.create({
      mode: "setup",
      currency: product.currency,
      locale: en ? "en" : "es",
      customer: customer.id,
      allowed_payment_method_types: ["card"],
      billing_address_collection: "auto",
      metadata,
      setup_intent_data: { metadata },
      custom_text: {
        submit: {
          message: en
            ? `€0 today. On ${renewalYmd} you'll pay only the prorated share (${proratedLabel}) until month-end, then €50/month on the 1st.`
            : `0 € hoy. El ${renewalLabel} se cobrará solo la parte proporcional (${proratedLabel}) hasta fin de mes y desde el ${nextFirstLabel} 50 €/mes cada día 1.`,
        },
      },
      success_url: `${origin}${path}?ok=1`,
      cancel_url: `${origin}${path}?plan=${planId}`,
    });

    if (!session.url) {
      return NextResponse.json(
        { error: "No se pudo abrir el pago" },
        { status: 502 },
      );
    }
    return NextResponse.json({ url: session.url });
  }

  // Caso B: Renovación día 1 (mensual) o cuota trimestral/semestral/anual -> Checkout mode="subscription"
  const priceId = process.env[product.priceEnv] ?? "";
  const lineItem: Stripe.Checkout.SessionCreateParams.LineItem =
    priceId !== ""
      ? { price: priceId, quantity: 1 }
      : {
          quantity: 1,
          price_data: {
            currency: product.currency,
            unit_amount: product.amountCents,
            product_data: {
              name: product.name,
              description: product.description,
            },
            recurring: {
              interval: product.interval,
              interval_count: product.intervalCount ?? 1,
            },
          },
        };

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    locale: en ? "en" : "es",
    line_items: [lineItem],
    customer: customer.id,
    allowed_payment_method_types: ["card"],
    payment_method_collection: "always",
    billing_address_collection: "auto",
    metadata,
    subscription_data: {
      trial_end: trialEnd,
      metadata,
      trial_settings: { end_behavior: { missing_payment_method: "cancel" } },
    },
    custom_text: {
      submit: {
        message: en
          ? `€0 today. Your first card charge is on ${renewalYmd}. Cancel anytime.`
          : `0 € hoy. Tu primer cobro con tarjeta será el ${renewalLabel}. Cancelación en cualquier momento.`,
      },
    },
    success_url: `${origin}${path}?ok=1`,
    cancel_url: `${origin}${path}?plan=${planId}`,
  });

  if (!session.url) {
    return NextResponse.json(
      { error: "No se pudo abrir el pago" },
      { status: 502 },
    );
  }
  return NextResponse.json({ url: session.url });
}

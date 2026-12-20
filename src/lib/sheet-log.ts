import type Stripe from "stripe";

import { getProduct } from "@/lib/catalog";

/**
 * Registro de cobros en la hoja de Google «Control Caja Social Gym».
 *
 * La web llama a un Google Apps Script (web app, ver docs/apps-script-registro-cobros.gs)
 * cada vez que Stripe confirma un cobro. El script añade la fila en «Control de caja»
 * y deja el detalle en la pestaña «Cobros online». Es idempotente por id de Stripe.
 *
 * Variables (se definen en Netlify, nunca en el código):
 * - SHEET_LOG_URL: URL de la web app de Apps Script (acaba en /exec).
 * - SHEET_LOG_TOKEN: clave que también está dentro del script.
 * - SHEET_LOG_INCLUDE_TEST=1 (opcional): registra también cobros en modo prueba.
 */

export type SheetLogKind = "primer pago" | "renovación" | "prueba";

export interface SheetLogEntry {
  /** Id de Stripe que identifica el cobro (cs_… o in_…). Clave de idempotencia. */
  id: string;
  /** Fecha del cobro en Europe/Madrid, yyyy-MM-dd. */
  date: string;
  /** Hora del cobro en Europe/Madrid, HH:mm. */
  time: string;
  product: string;
  /** Importe cobrado en euros, IVA incluido. */
  amount: number;
  name: string;
  email: string;
  kind: SheetLogKind;
  livemode: boolean;
}

const REQUEST_TIMEOUT_MS = 8000;

export function sheetLogEnabled(): boolean {
  return (
    (process.env.SHEET_LOG_URL ?? "") !== "" &&
    (process.env.SHEET_LOG_TOKEN ?? "") !== ""
  );
}

function madridParts(unixSeconds: number): { date: string; time: string } {
  const when = new Date(unixSeconds * 1000);
  const date = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
  }).format(when);
  const time = new Intl.DateTimeFormat("es-ES", {
    timeZone: "Europe/Madrid",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(when);
  return { date, time };
}

/** Fila para un checkout completado (bonos, planes, Coach: primer pago o prueba gratis). */
export function entryFromCheckoutSession(
  session: Stripe.Checkout.Session,
  livemode: boolean,
): SheetLogEntry | undefined {
  if (session.payment_status !== "paid" && session.status !== "complete") {
    return undefined;
  }
  const productId = session.metadata?.["productId"] ?? "";
  const product = getProduct(productId);
  const cents = session.amount_total ?? 0;
  const isTrial =
    cents === 0 &&
    session.mode === "subscription" &&
    (product?.trialDays ?? 0) > 0;
  const { date, time } = madridParts(session.created);
  return {
    id: session.id,
    date,
    time,
    product: product?.name ?? (productId || "Compra online"),
    amount: cents / 100,
    name: session.customer_details?.name ?? session.metadata?.["name"] ?? "",
    email:
      session.customer_details?.email ??
      session.customer_email ??
      session.metadata?.["email"] ??
      "",
    kind: isTrial ? "prueba" : "primer pago",
    livemode,
  };
}

/**
 * Fila para una factura de suscripción pagada. La primera factura de un checkout
 * (billing_reason subscription_create) ya la registra el checkout, así que se omite.
 */
export function entryFromInvoice(
  invoice: Stripe.Invoice,
  livemode: boolean,
): SheetLogEntry | undefined {
  if (invoice.billing_reason === "subscription_create") return undefined;
  const cents = invoice.amount_paid ?? 0;
  if (cents <= 0) return undefined;

  const subscriptionMeta = invoice.parent?.subscription_details?.metadata;
  const productId = subscriptionMeta?.["productId"] ?? "";
  const product = getProduct(productId);
  const lineDescription = invoice.lines?.data?.[0]?.description ?? "";
  // Coach: el primer cobro tras la prueba gratis (9,99 €) no es una renovación.
  const isFirstAfterTrial =
    product?.firstCycleCents !== undefined &&
    cents === product.firstCycleCents &&
    product.firstCycleCents !== product.amountCents;
  const paidAt = invoice.status_transitions?.paid_at ?? invoice.created;
  const { date, time } = madridParts(paidAt);
  return {
    id: invoice.id ?? "",
    date,
    time,
    product: product?.name ?? (lineDescription || "Suscripción"),
    amount: cents / 100,
    name: invoice.customer_name ?? "",
    email: invoice.customer_email ?? "",
    kind: isFirstAfterTrial ? "primer pago" : "renovación",
    livemode,
  };
}

async function postOnce(entry: SheetLogEntry): Promise<void> {
  const url = process.env.SHEET_LOG_URL ?? "";
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({
      token: process.env.SHEET_LOG_TOKEN ?? "",
      ...entry,
    }),
    redirect: "follow",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const text = await response.text();
  let parsed: { ok?: boolean; error?: string } = {};
  try {
    parsed = JSON.parse(text) as { ok?: boolean; error?: string };
  } catch {
    // Respuesta que no es JSON (p. ej. página de login de Google): tratamos como fallo.
  }
  if (!response.ok || parsed.ok !== true) {
    throw new Error(
      "Sheet log rejected (" +
        String(response.status) +
        "): " +
        (parsed.error ?? text.slice(0, 120)),
    );
  }
}

/**
 * Añade el cobro a la hoja. NUNCA lanza: si falla, solo escribe en el log del servidor
 * (con los datos de la fila para poder meterla a mano) y el webhook sigue su curso.
 */
export async function logPaymentToSheet(
  entry: SheetLogEntry | undefined,
): Promise<void> {
  try {
    if (entry === undefined || entry.id === "") return;
    if (!sheetLogEnabled()) return;
    if (!entry.livemode && process.env.SHEET_LOG_INCLUDE_TEST !== "1") return;

    try {
      await postOnce(entry);
    } catch {
      // Un reintento: el script es idempotente por id, no duplica.
      await postOnce(entry);
    }
  } catch (error) {
    console.error(
      "Sheet log failed (cobro NO añadido a la hoja)",
      JSON.stringify(entry),
      error instanceof Error ? error.message : error,
    );
  }
}

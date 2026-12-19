/**
 * Product catalog for Stripe Checkout.
 *
 * Prices are in euro cents. A matching `STRIPE_PRICE_*` env var, when set,
 * is used as the Checkout `price` id; otherwise Checkout is created with
 * inline `price_data` so test mode works before any Price exists in Stripe.
 */

export type ProductType = "gym_pass" | "membership" | "digital";

export type CatalogProductId =
  | "bono-1-dia"
  | "bono-7-dias"
  | "bono-5-accesos"
  | "bono-15-accesos"
  | "mensual"
  | "trimestral"
  | "semestral"
  | "anual"
  | "hyrox-plan-8-semanas"
  | "hyrox-guia-estrategia"
  | "hyrox-pack-completo";

export interface CatalogProduct {
  id: CatalogProductId;
  name: string;
  description: string;
  /** Amount in euro cents. */
  amountCents: number;
  currency: "eur";
  type: ProductType;
  mode: "payment" | "subscription";
  interval?: "month" | "year";
  intervalCount?: number;
  /** Env var that may hold a Stripe Price id. */
  priceEnv: string;
  collectPhone: boolean;
  /** Digital files unlocked after payment. */
  downloads?: readonly DigitalDownload[];
}

export interface DigitalDownload {
  id: string;
  label: string;
  filename: string;
}

export const catalog = [
  {
    id: "bono-1-dia",
    name: "Bono 1 día",
    description:
      "Un día completo en Social Gym Calahorra: sala, clases y zona HYROX.",
    amountCents: 900,
    currency: "eur",
    type: "gym_pass",
    mode: "payment",
    priceEnv: "STRIPE_PRICE_BONO_1_DIA",
    collectPhone: true,
  },
  {
    id: "bono-7-dias",
    name: "Bono 7 días",
    description:
      "Siete días de acceso completo a sala, clases dirigidas y HYROX.",
    amountCents: 2500,
    currency: "eur",
    type: "gym_pass",
    mode: "payment",
    priceEnv: "STRIPE_PRICE_BONO_7_DIAS",
    collectPhone: true,
  },
  {
    id: "bono-5-accesos",
    name: "Bono 5 accesos",
    description:
      "Cinco entradas al gimnasio, sin fecha de caducidad inmediata.",
    amountCents: 2500,
    currency: "eur",
    type: "gym_pass",
    mode: "payment",
    priceEnv: "STRIPE_PRICE_BONO_5_ACCESOS",
    collectPhone: true,
  },
  {
    id: "bono-15-accesos",
    name: "Bono 15 accesos",
    description: "Quince entradas al gimnasio para entrenar a tu ritmo.",
    amountCents: 6500,
    currency: "eur",
    type: "gym_pass",
    mode: "payment",
    priceEnv: "STRIPE_PRICE_BONO_15_ACCESOS",
    collectPhone: true,
  },
  {
    id: "mensual",
    name: "Cuota Mensual",
    description:
      "Acceso ilimitado durante 1 mes. Renovación automática cada mes.",
    amountCents: 5000,
    currency: "eur",
    type: "membership",
    mode: "subscription",
    interval: "month",
    intervalCount: 1,
    priceEnv: "STRIPE_PRICE_MENSUAL",
    collectPhone: true,
  },
  {
    id: "trimestral",
    name: "Cuota Trimestral",
    description:
      "Acceso ilimitado durante 3 meses. Renovación automática cada trimestre.",
    amountCents: 14000,
    currency: "eur",
    type: "membership",
    mode: "subscription",
    interval: "month",
    intervalCount: 3,
    priceEnv: "STRIPE_PRICE_TRIMESTRAL",
    collectPhone: true,
  },
  {
    id: "semestral",
    name: "Cuota Semestral",
    description:
      "Acceso ilimitado durante 6 meses. Renovación automática cada semestre.",
    amountCents: 27000,
    currency: "eur",
    type: "membership",
    mode: "subscription",
    interval: "month",
    intervalCount: 6,
    priceEnv: "STRIPE_PRICE_SEMESTRAL",
    collectPhone: true,
  },
  {
    id: "anual",
    name: "Cuota Anual",
    description:
      "Acceso ilimitado durante 12 meses. Renovación automática cada año.",
    amountCents: 50000,
    currency: "eur",
    type: "membership",
    mode: "subscription",
    interval: "year",
    intervalCount: 1,
    priceEnv: "STRIPE_PRICE_ANUAL",
    collectPhone: true,
  },
  {
    id: "hyrox-plan-8-semanas",
    name: "Plan Oficial 8 Semanas HYROX",
    description:
      "Plan de 8 semanas para Open, Pro y Parejas. Entrega digital inmediata.",
    amountCents: 2900,
    currency: "eur",
    type: "digital",
    mode: "payment",
    priceEnv: "STRIPE_PRICE_HYROX_PLAN_8_SEMANAS",
    collectPhone: false,
    downloads: [
      {
        id: "plan-open",
        label: "Plan 8 semanas · Open",
        filename: "hyrox-plan-8-semanas-open.pdf",
      },
      {
        id: "plan-pro",
        label: "Plan 8 semanas · Pro",
        filename: "hyrox-plan-8-semanas-pro.pdf",
      },
      {
        id: "plan-parejas",
        label: "Plan 8 semanas · Parejas",
        filename: "hyrox-plan-8-semanas-parejas.pdf",
      },
    ],
  },
  {
    id: "hyrox-guia-estrategia",
    name: "Guía de Estrategia, Ritmos y Transiciones HYROX",
    description:
      "Cómo repartir el esfuerzo, ritmos objetivo y transiciones entre estaciones.",
    amountCents: 1400,
    currency: "eur",
    type: "digital",
    mode: "payment",
    priceEnv: "STRIPE_PRICE_HYROX_GUIA_ESTRATEGIA",
    collectPhone: false,
    downloads: [
      {
        id: "guia",
        label: "Guía de estrategia HYROX",
        filename: "hyrox-guia-estrategia.pdf",
      },
    ],
  },
  {
    id: "hyrox-pack-completo",
    name: "Pack Completo HYROX",
    description:
      "Plan 8 semanas, guía de estrategia y simulacro. Entrega digital inmediata.",
    amountCents: 3900,
    currency: "eur",
    type: "digital",
    mode: "payment",
    priceEnv: "STRIPE_PRICE_HYROX_PACK_COMPLETO",
    collectPhone: false,
    downloads: [
      {
        id: "plan-open",
        label: "Plan 8 semanas · Open",
        filename: "hyrox-plan-8-semanas-open.pdf",
      },
      {
        id: "plan-pro",
        label: "Plan 8 semanas · Pro",
        filename: "hyrox-plan-8-semanas-pro.pdf",
      },
      {
        id: "plan-parejas",
        label: "Plan 8 semanas · Parejas",
        filename: "hyrox-plan-8-semanas-parejas.pdf",
      },
      {
        id: "guia",
        label: "Guía de estrategia HYROX",
        filename: "hyrox-guia-estrategia.pdf",
      },
      {
        id: "simulacro",
        label: "Simulacro HYROX",
        filename: "hyrox-simulacro.pdf",
      },
    ],
  },
] as const satisfies readonly CatalogProduct[];

const byId = new Map<string, CatalogProduct>(
  catalog.map((product) => [product.id, product]),
);

export function getProduct(id: string): CatalogProduct | undefined {
  return byId.get(id);
}

export function isCatalogProductId(id: string): id is CatalogProductId {
  return byId.has(id);
}

export function formatEuros(amountCents: number): string {
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
  }).format(amountCents / 100);
}

export function eurosFromCents(amountCents: number): number {
  return amountCents / 100;
}

/** Day-pass purchases can credit their amount toward the monthly membership. */
export function isUpsellEligible(product: CatalogProduct): boolean {
  return product.type === "gym_pass";
}

export const MEMBERSHIP_UPSELL_ID: CatalogProductId = "mensual";

export const UPSELL_WINDOW_DAYS = 7;

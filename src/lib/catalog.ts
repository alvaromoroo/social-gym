/**
 * Product catalog for Stripe Checkout.
 *
 * Prices are in euro cents. A matching `STRIPE_PRICE_*` env var, when set,
 * is used as the Checkout `price` id; otherwise Checkout is created with
 * inline `price_data` so test mode works before any Price exists in Stripe.
 */

export type ProductType = "gym_pass" | "membership" | "digital" | "coach";

export type CatalogProductId =
  | "pase-primera-visita"
  | "bono-1-dia"
  | "bono-7-dias"
  | "bono-navidad-10-dias"
  | "bono-5-accesos"
  | "bono-15-accesos"
  | "mensual"
  | "trimestral"
  | "semestral"
  | "anual"
  | "hyrox-plan-8-semanas"
  | "hyrox-guia-estrategia"
  | "hyrox-alimentacion"
  | "hyrox-pack-completo"
  | "plan-fuerza-8-semanas"
  | "plan-perdida-peso-8-semanas"
  | "pack-completo-online"
  | "coach-online";

export interface CatalogProduct {
  id: CatalogProductId;
  name: string;
  description: string;
  /** Optional detailed list of what the product includes. */
  includes?: readonly { title: string; detail: string }[];
  /** Amount in euro cents. */
  amountCents: number;
  currency: "eur";
  type: ProductType;
  mode: "payment" | "subscription";
  interval?: "month" | "year";
  intervalCount?: number;
  /** Env var that may hold a Stripe Price id. */
  priceEnv: string;
  /** Virtuagym membership definition activated on purchase (gym products only). */
  virtuagymMembershipId?: number;
  collectPhone: boolean;
  /** Free trial days (card required, nothing charged during the trial). */
  trialDays?: number;
  /** Amount in cents charged for the first billing cycle after the trial. */
  firstCycleCents?: number;
  /** Digital files unlocked after payment. */
  downloads?: readonly DigitalDownload[];
}

export interface DigitalDownload {
  id: string;
  label: string;
  filename: string;
}

const hyroxPlanDownloads: readonly DigitalDownload[] = [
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
];

const hyroxGuiaDownload: DigitalDownload = {
  id: "guia",
  label: "Guía de estrategia HYROX",
  filename: "hyrox-guia-estrategia.pdf",
};

const hyroxSimulacroDownload: DigitalDownload = {
  id: "simulacro",
  label: "Simulacro HYROX",
  filename: "hyrox-simulacro.pdf",
};

const hyroxAlimentacionDownload: DigitalDownload = {
  id: "hyrox-alimentacion",
  label: "Plan de Alimentación HYROX",
  filename: "hyrox-alimentacion.pdf",
};

const fuerzaDownload: DigitalDownload = {
  id: "plan-fuerza",
  label: "Plan de Fuerza · 8 Semanas",
  filename: "plan-fuerza-8-semanas.pdf",
};

const perdidaPesoDownload: DigitalDownload = {
  id: "plan-perdida-peso",
  label: "Plan Pérdida de Peso · 8 Semanas",
  filename: "plan-perdida-peso-8-semanas.pdf",
};

export const catalog = [
  {
    id: "pase-primera-visita",
    name: "Pase 1ª visita · Social Gym (solo online)",
    description:
      "1 día completo en Social Gym Fitness Club + 2ª visita o clase dirigida de regalo la semana siguiente en tu app.",
    amountCents: 299,
    currency: "eur",
    type: "gym_pass",
    mode: "payment",
    priceEnv: "STRIPE_PRICE_PASE_PRIMERA_VISITA",
    virtuagymMembershipId: 425750,
    collectPhone: true,
  },
  {
    id: "bono-1-dia",
    name: "Bono 1 día",
    description:
      "Un día completo con acceso a todo el gimnasio + 1 clase dirigida incluida (sala, HYROX y clases). Si en 7 días pasas a Cuota Mensual o Bono de 15 accesos, te descontamos los 9 €.",
    amountCents: 900,
    currency: "eur",
    type: "gym_pass",
    mode: "payment",
    priceEnv: "STRIPE_PRICE_BONO_1_DIA",
    virtuagymMembershipId: 425750,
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
    virtuagymMembershipId: 408613,
    collectPhone: true,
  },
  {
    id: "bono-navidad-10-dias",
    name: "Bono Navidad · 10 días con clases",
    description:
      "Diez días completos consecutivos en Social Gym Calahorra: sala de entrenamiento, todas las clases dirigidas y zona oficial HYROX.",
    amountCents: 2900,
    currency: "eur",
    type: "gym_pass",
    mode: "payment",
    priceEnv: "STRIPE_PRICE_BONO_NAVIDAD_10_DIAS",
    virtuagymMembershipId: 424965,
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
    virtuagymMembershipId: 408616,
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
    virtuagymMembershipId: 408617,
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
    virtuagymMembershipId: 408706,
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
    virtuagymMembershipId: 408729,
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
    virtuagymMembershipId: 408730,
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
    virtuagymMembershipId: 408766,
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
    downloads: hyroxPlanDownloads,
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
    downloads: [hyroxGuiaDownload],
  },
  {
    id: "hyrox-alimentacion",
    name: "Plan de Alimentación HYROX",
    description:
      "Macros por peso, carga 72h, protocolo de carrera, hidratación y 7 días de menús en España.",
    amountCents: 1900,
    currency: "eur",
    type: "digital",
    mode: "payment",
    priceEnv: "STRIPE_PRICE_HYROX_ALIMENTACION",
    collectPhone: false,
    downloads: [hyroxAlimentacionDownload],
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
      ...hyroxPlanDownloads,
      hyroxGuiaDownload,
      hyroxSimulacroDownload,
    ],
  },
  {
    id: "plan-fuerza-8-semanas",
    name: "Plan de Fuerza · 8 Semanas",
    description:
      "Periodización en 2 bloques, rutinas de 3 y 4 días, RIR/RPE y registro de marcas.",
    amountCents: 2400,
    currency: "eur",
    type: "digital",
    mode: "payment",
    priceEnv: "STRIPE_PRICE_PLAN_FUERZA_8_SEMANAS",
    collectPhone: false,
    downloads: [fuerzaDownload],
  },
  {
    id: "plan-perdida-peso-8-semanas",
    name: "Plan Pérdida de Peso · 8 Semanas",
    description:
      "Entreno fuerza + metabólico 4 días, déficit sostenible, menú de 7 días y lista de compra.",
    amountCents: 2400,
    currency: "eur",
    type: "digital",
    mode: "payment",
    priceEnv: "STRIPE_PRICE_PLAN_PERDIDA_PESO_8_SEMANAS",
    collectPhone: false,
    downloads: [perdidaPesoDownload],
  },
  {
    id: "pack-completo-online",
    name: "Pack Completo Social Gym + HYROX",
    description:
      "Todos los planes: Alimentación HYROX, Fuerza, Pérdida de Peso, Open/Pro/Parejas, Guía y Simulacro.",
    includes: [
      { title: "Plan de Alimentación HYROX", detail: "pautas, cargas y timing para rendir al máximo" },
      { title: "Plan de Fuerza e Hipertrofia", detail: "progresiones semanales listas para aplicar" },
      { title: "Plan de Pérdida de Peso", detail: "nutrición y entrenamiento sostenibles" },
      { title: "Programación HYROX Open, Pro y Parejas", detail: "sesiones estructuradas por categoría" },
      { title: "Guía Completa de Competición", detail: "estrategia de estaciones, transiciones y ritmos" },
      { title: "Protocolo de Simulacro Oficial", detail: "test completo para llegar preparado al día de carrera" },
    ],
    amountCents: 4900,
    currency: "eur",
    type: "digital",
    mode: "payment",
    priceEnv: "STRIPE_PRICE_PACK_COMPLETO_ONLINE",
    collectPhone: false,
    downloads: [
      hyroxAlimentacionDownload,
      fuerzaDownload,
      perdidaPesoDownload,
      ...hyroxPlanDownloads,
      hyroxGuiaDownload,
      hyroxSimulacroDownload,
    ],
  },
  {
    id: "coach-online",
    name: "Coach Online Social Gym",
    description:
      "Servicio personalizado 24/7 por Telegram con seguimiento diario. Prueba gratis 1 día, después el primer mes 9,99 € y después 29,99 €/mes.",
    amountCents: 2999,
    currency: "eur",
    type: "coach",
    mode: "subscription",
    interval: "month",
    intervalCount: 1,
    priceEnv: "STRIPE_PRICE_COACH_ONLINE",
    collectPhone: false,
    trialDays: 1,
    firstCycleCents: 999,
    downloads: [
      hyroxAlimentacionDownload,
      fuerzaDownload,
      perdidaPesoDownload,
      ...hyroxPlanDownloads,
      hyroxGuiaDownload,
      hyroxSimulacroDownload,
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

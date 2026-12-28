import type { MembershipPlan } from "@/types/content";

/**
 * The four memberships, in ascending commitment.
 *
 * Names, prices, durations and product ids were read from the live Virtuagym
 * webshop on 2026-09-02, not from the design file. They render as our own HTML
 * on /membresias and must be re-checked whenever the shop changes — it is on
 * the monthly maintenance checklist (§6.4).
 *
 * Access is identical across all four; only duration and price differ, so the
 * page's job is to make the longer-commitment discount legible rather than to
 * invent feature tiers.
 */
export const plans = [
  {
    slug: "mensual",
    name: "Mensual",
    price: 50,
    period: "mes",
    months: 1,
    durationLabel: "1\u00a0mes",
    periodLabel: "al mes",
    badge: "",
    pitch:
      "Pagas con tarjeta, se renueva sola y entras con el QR. Sin colas y sin renovar a mano.",
    monthlyLabel: "50,00\u00a0€ al mes",
    savingLabel: "",
    description:
      "Acceso ilimitado al gimnasio durante 1 mes desde la fecha de activación.",
    features: [
      "Sala y máquinas sin límite",
      "Todas las clases dirigidas",
      "Se autorrenueva cada mes",
    ],
    highlighted: false,
    productId: "a200b6e5769ada04db734a5e84032ce49ba8",
  },
  {
    slug: "trimestral",
    name: "Trimestral",
    price: 140,
    period: "trimestre",
    months: 3,
    durationLabel: "3\u00a0meses",
    periodLabel: "cada 3 meses",
    badge: "Recomendada",
    pitch:
      "El tiempo justo para que entrenar deje de costarte y empiece a apetecerte.",
    monthlyLabel: "46,67\u00a0€ al mes",
    savingLabel: "Ahorras 10\u00a0€",
    description:
      "Acceso ilimitado al gimnasio durante 3 meses desde la fecha de activación.",
    features: [
      "Sala y máquinas sin límite",
      "Todas las clases dirigidas",
      "Se autorrenueva cada 3 meses",
    ],
    highlighted: true,
    productId: "f2740c4d8cb727d87c0e456d95022cd155ab",
  },
  {
    slug: "semestral",
    name: "Semestral",
    price: 270,
    period: "semestre",
    months: 6,
    durationLabel: "6\u00a0meses",
    periodLabel: "cada 6 meses",
    badge: "Ahorras un 10 %",
    pitch: "Medio año da para cambiar de verdad. Sale a 45\u00a0€ al mes.",
    monthlyLabel: "45,00\u00a0€ al mes",
    savingLabel: "Ahorras 30\u00a0€",
    description:
      "Acceso ilimitado al gimnasio durante 6 meses desde la fecha de activación.",
    features: [
      "Sala y máquinas sin límite",
      "Todas las clases dirigidas",
      "Se autorrenueva cada 6 meses",
    ],
    highlighted: false,
    productId: "df50802a3af366cf8c305c8d9a72f8ea7c9b",
  },
  {
    slug: "anual",
    name: "Anual",
    price: 500,
    period: "año",
    months: 12,
    durationLabel: "12\u00a0meses",
    periodLabel: "cada año",
    badge: "Ahorras un 17 %",
    pitch:
      "Si ya lo tienes claro. Sale a 41,67\u00a0€ al mes y te olvidas del tema hasta el año que viene.",
    monthlyLabel: "41,67\u00a0€ al mes",
    savingLabel: "Ahorras 100\u00a0€",
    description:
      "Acceso ilimitado al gimnasio durante 1 año desde la fecha de activación.",
    features: [
      "Sala y máquinas sin límite",
      "Todas las clases dirigidas",
      "Se autorrenueva cada año",
    ],
    highlighted: false,
    productId: "3fbf1cbd59514d585a5e94f28321dda13f14",
  },
] satisfies MembershipPlan[];

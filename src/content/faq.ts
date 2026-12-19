import type { FaqItem } from "@/types/content";

/**
 * Site-wide FAQ, shown on /membresias.
 */
export const faq = [
  {
    question: "¿Puedo probar el gimnasio sin hacerme socio?",
    answer:
      "Sí. Tienes bono de 1 día (9 €), 7 días (25 €), 5 accesos (25 €) y 15 accesos (65 €). Si pasas a la cuota mensual en 7 días, te descontamos lo pagado del bono.",
  },
  {
    question: "¿Puedo cancelar cuando quiera?",
    answer:
      "Sí. Las cuatro membresías se autorrenuevan al final de su periodo, y puedes darlas de baja en cualquier momento antes de la siguiente renovación, sin penalización.",
  },
  {
    question: "¿Las clases dirigidas cuestan aparte?",
    answer:
      "No. Cualquier membresía incluye todas las disciplinas y todas las clases del horario. Solo necesitas reservar plaza en la app.",
  },
  {
    question: "¿Cuándo empieza a contar mi periodo?",
    answer:
      "Desde la fecha de activación, que es el día en que completas el pago. A partir de ahí tienes acceso ilimitado durante todo el periodo contratado.",
  },
  {
    question: "¿Necesito la app para entrenar?",
    answer:
      "Sí. El acceso a la sala se hace con un código QR desde la propia app, y las clases dirigidas también se reservan ahí. Es gratuita y está disponible para iOS y Android.",
  },
] satisfies FaqItem[];

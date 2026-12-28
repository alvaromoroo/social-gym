import type { FaqItem } from "@/types/content";

/**
 * Site-wide FAQ, shown on /membresias.
 */
export const faq = [
  {
    question: "¿Puedo probar el gimnasio sin hacerme socio?",
    answer:
      "Sí. Tienes bono de 1\u00a0día (9\u00a0€), 7\u00a0días (25\u00a0€), 5\u00a0accesos (25\u00a0€) y 15\u00a0accesos (65\u00a0€). Si pasas a la cuota mensual en 7\u00a0días, te descontamos lo pagado del bono.",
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

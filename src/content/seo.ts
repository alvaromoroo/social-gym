import type { PageSeo } from "@/types/seo";

/**
 * One entry per route. Keywords come from the map in AGENTS.md §8.3 and are
 * pending validation in a real volume tool during week 1.
 *
 * Keys are the Spanish paths and double as the canonical source — the English
 * routes canonicalise to these, since no English content exists yet (§4.3).
 *
 * The three legal routes are not in the §8.3 map and carry no keyword target;
 * their titles sit below the 50-char floor because padding a legal page title
 * with filler helps nobody.
 */
export const pageSeo = {
  "/": {
    title: "Gimnasio en Calahorra, La Rioja · 365 días | Social Gym",
    description:
      "Gimnasio y centro oficial Hyrox en Calahorra, La Rioja, abierto los 365 días. Boxeo, jiu-jitsu, pilates, spinning y más en una sola cuota. Sin egos.",
    path: "/",
    primaryKeyword: "gimnasio calahorra",
    secondaryKeywords: [
      "gimnasio en calahorra",
      "gimnasio la rioja",
      "centro de entrenamiento calahorra",
    ],
  },
  "/bienvenida": {
    title: "Tu Guía de Inicio · Primeros 14 Días | Social Gym Calahorra",
    description:
      "Descarga gratis tu Guía de Inicio Social Gym: plan semanal de 14 días, 3 rutinas en sala con Mini-HYROX y guía práctica de alimentación real.",
    path: "/bienvenida",
    primaryKeyword: "guia inicio gimnasio calahorra",
    secondaryKeywords: ["rutinas gimnasio principiantes", "guia social gym"],
  },
  "/alta": {
    title: "Alta de nuevo socio en 1 minuto | Social Gym Calahorra",
    description:
      "Date de alta online en Social Gym Calahorra en 1 minuto. Completa tus datos, activa tu acceso con QR y entra en el sorteo mensual.",
    path: "/alta",
    primaryKeyword: "alta gimnasio calahorra",
    secondaryKeywords: ["registro social gym", "hacerse socio social gym"],
  },
  "/primera-visita": {
    title: "Pase 1ª visita · 2,99 € (solo online) | Social Gym Fitness Club",
    description:
      "Ven a entrenar tu primera vez a Social Gym Fitness Club por 2,99 € solo online y llévate una 2ª visita o clase dirigida gratis la semana siguiente en tu app.",
    path: "/primera-visita",
    primaryKeyword: "probar gimnasio calahorra",
    secondaryKeywords: [
      "primera visita social gym",
      "pase dia gimnasio calahorra",
      "clases hyrox calahorra",
    ],
  },
  "/empezar": {
    title: "Pagar online · bonos y HYROX | Social Gym Calahorra",
    description:
      "Paga online en Social Gym Calahorra: bono 1 día 9 €, bono 7 días 25 €, 5 accesos y programas HYROX. Stripe, alta al instante y acceso con QR.",
    path: "/empezar",
    primaryKeyword: "pagar gimnasio calahorra",
    secondaryKeywords: ["bono gimnasio calahorra", "pago online social gym"],
  },
  "/membresias": {
    title: "Pagar online · cuotas y bonos | Social Gym Calahorra",
    description:
      "Paga online tu cuota de Social Gym Calahorra: mensual 50 € automática, bonos desde 9 € y planes trimestral, semestral y anual. Alta al instante.",
    path: "/membresias",
    primaryKeyword: "precios gimnasio calahorra",
    secondaryKeywords: [
      "tarifas gimnasio calahorra",
      "cuota gimnasio calahorra",
    ],
  },
  "/pase-prueba": {
    title: "Pase de prueba 9 € en Calahorra | Social Gym",
    description:
      "Entrena un día en Social Gym Calahorra por 9 €. Sala, clases y HYROX, abierto 365 días. Si pasas a mensual en 7 días, te descontamos el bono.",
    path: "/pase-prueba",
    primaryKeyword: "pase prueba gimnasio calahorra",
    secondaryKeywords: ["bono 1 dia gimnasio calahorra"],
  },
  "/oferta-7-dias": {
    title: "Bono 7 días por 25 € | Social Gym Calahorra",
    description:
      "Prueba Social Gym una semana por 25 €. Acceso completo a sala, HYROX y clases en Calahorra, Rincón de Soto, Autol, Alfaro y Arnedo.",
    path: "/oferta-7-dias",
    primaryKeyword: "bono 7 dias gimnasio calahorra",
    secondaryKeywords: ["oferta gimnasio calahorra"],
  },
  "/navidad": {
    title: "Bono Navidad 10 días por 29 € | Social Gym Calahorra",
    description:
      "¿Vuelves a Calahorra por Navidad? Entrena 10 días en Social Gym por 29 € con sala de musculación, todas las clases dirigidas y zona oficial HYROX.",
    path: "/navidad",
    primaryKeyword: "bono navidad gimnasio calahorra",
    secondaryKeywords: [
      "gimnasio calahorra navidad",
      "bono 10 dias gimnasio calahorra",
    ],
  },
  "/hyrox-programas": {
    title: "Programas HYROX oficiales | Social Gym Training Club",
    description:
      "Plan 8 semanas, guía de estrategia y pack completo HYROX. Tienda digital del Centro Oficial, con entrega inmediata en toda España y LATAM.",
    path: "/hyrox-programas",
    primaryKeyword: "plan entrenamiento hyrox",
    secondaryKeywords: ["programa hyrox 8 semanas", "guia hyrox"],
  },
  "/coach": {
    title: "Tu chat con tu coach | Social Gym",
    description:
      "Chat privado con tu entrenador de Coach Online Social Gym. Acceso exclusivo para alumnos.",
    path: "/coach",
    primaryKeyword: "",
    secondaryKeywords: [],
  },
  "/gracias": {
    title: "Pago confirmado | Social Gym",
    description:
      "Tu pago en Social Gym está confirmado. Descarga tu programa HYROX o activa el acceso al gimnasio desde la app.",
    path: "/gracias",
    primaryKeyword: "",
    secondaryKeywords: [],
  },
  "/disciplinas": {
    title: "Clases dirigidas en Calahorra | Social Gym Calahorra",
    description:
      "Diez clases dirigidas en un mismo centro de Calahorra: Hyrox, ATHX, boxeo, jiu-jitsu, spinning, pilates, core y fuerza. Elige la tuya y empieza hoy mismo.",
    path: "/disciplinas",
    primaryKeyword: "clases dirigidas calahorra",
    secondaryKeywords: ["actividades gimnasio calahorra"],
  },
  "/disciplinas/hyrox": {
    title: "Hyrox en Calahorra, La Rioja · Centro oficial | Social Gym",
    description:
      "Centro oficial Hyrox en Calahorra, La Rioja. Prepara las ocho estaciones con material oficial y un plan real, tanto si compites como si empiezas de cero.",
    path: "/disciplinas/hyrox",
    primaryKeyword: "hyrox calahorra",
    secondaryKeywords: [
      "hyrox la rioja",
      "centro oficial hyrox la rioja",
      "entrenar hyrox",
    ],
  },
  "/disciplinas/boxeo": {
    title: "Clases de boxeo en Calahorra | Social Gym Calahorra",
    description:
      "Clases de boxeo en Calahorra para todos los niveles. Técnica, saco y trabajo de piernas en sesiones dirigidas. Sin sparring obligatorio ni egos.",
    path: "/disciplinas/boxeo",
    primaryKeyword: "boxeo calahorra",
    secondaryKeywords: ["clases de boxeo calahorra"],
  },
  "/disciplinas/athx": {
    title: "ATHX, entrenamiento híbrido en Calahorra | Social Gym",
    description:
      "ATHX en Calahorra: entrenamiento híbrido que combina fuerza, cardio y acondicionamiento metabólico en una sesión. Cargas, remo y SkiErg adaptados a tu nivel.",
    path: "/disciplinas/athx",
    primaryKeyword: "athx calahorra",
    secondaryKeywords: ["entrenamiento híbrido calahorra"],
  },
  "/disciplinas/pilates": {
    title: "Clases de pilates en Calahorra | Social Gym Calahorra",
    description:
      "Clases de pilates en Calahorra centradas en control, respiración y core. Sesiones tranquilas que se notan al día siguiente. Ideales para empezar a moverte.",
    path: "/disciplinas/pilates",
    primaryKeyword: "pilates calahorra",
    secondaryKeywords: ["clases de pilates calahorra"],
  },
  "/disciplinas/booty-power": {
    title: "Booty Power en Calahorra · Glúteo y cadera | Social Gym",
    description:
      "Clases de Booty Power en Calahorra: glúteo, cadera y cadena posterior con banda y carga progresiva. Series largas y una sesión que se nota de verdad.",
    path: "/disciplinas/booty-power",
    primaryKeyword: "booty power calahorra",
    secondaryKeywords: ["clases de gluteo calahorra"],
  },
  "/disciplinas/spinning": {
    title: "Clases de spinning en Calahorra · Ciclo indoor | Social Gym",
    description:
      "Clases de spinning en Calahorra: ciclo indoor por bloques de alta intensidad y sin impacto para rodillas ni tobillos. Tú decides la resistencia.",
    path: "/disciplinas/spinning",
    primaryKeyword: "spinning calahorra",
    secondaryKeywords: [
      "clases de spinning calahorra",
      "ciclo indoor la rioja",
    ],
  },
  "/disciplinas/entrenamiento-funcional": {
    title: "Entrenamiento funcional en Calahorra | Social Gym Calahorra",
    description:
      "Clases de entrenamiento funcional en Calahorra: fuerza de cuerpo entero con barra y mancuernas, técnica corregida y carga que sube semana a semana.",
    path: "/disciplinas/entrenamiento-funcional",
    primaryKeyword: "entrenamiento funcional calahorra",
    secondaryKeywords: ["clases de fuerza calahorra"],
  },
  "/disciplinas/core": {
    title: "Clases de Core en Calahorra · Abdomen y lumbar | Social Gym",
    description:
      "Clases de Core en Calahorra: abdomen profundo, lumbares y suelo pélvico en sesiones cortas y exigentes. La base que sostiene todo lo demás que entrenas.",
    path: "/disciplinas/core",
    primaryKeyword: "core calahorra",
    secondaryKeywords: ["clases de abdominales calahorra"],
  },
  "/disciplinas/hiit": {
    title: "Clases de HIIT en Calahorra · 30 minutos | Social Gym",
    description:
      "Clases de HIIT en Calahorra: media hora de intervalos de alta intensidad y descansos cortos. El entreno más rápido del horario y el que más se nota.",
    path: "/disciplinas/hiit",
    primaryKeyword: "hiit calahorra",
    secondaryKeywords: ["entrenamiento interválico calahorra"],
  },
  "/disciplinas/bjj": {
    title: "Brazilian Jiu-Jitsu en Calahorra | Social Gym Calahorra",
    description:
      "Clases de Brazilian Jiu-Jitsu en Calahorra: control, transiciones y sumisión en el suelo. Noventa minutos donde la técnica gana siempre a la fuerza.",
    path: "/disciplinas/bjj",
    primaryKeyword: "jiu jitsu calahorra",
    secondaryKeywords: ["brazilian jiu jitsu la rioja"],
  },
  "/horarios": {
    title: "Horarios de clases y gimnasio | Social Gym Calahorra",
    description:
      "Horario completo del gimnasio en Calahorra y de todas las clases dirigidas, día a día. Abrimos los 365 días del año. Reserva tu plaza desde la app.",
    path: "/horarios",
    primaryKeyword: "horario gimnasio calahorra",
    secondaryKeywords: ["horarios clases gimnasio calahorra"],
  },
  "/contacto": {
    title: "Contacto y teléfono del gimnasio | Social Gym Calahorra",
    description:
      "Teléfono, dirección y horarios del gimnasio Social Gym en Calahorra. Estamos en C. Viacampo 12 bis. Escríbenos o pásate a conocer la sala sin cita.",
    path: "/contacto",
    primaryKeyword: "gimnasio calahorra telefono",
    secondaryKeywords: ["gimnasio calahorra direccion"],
  },
  "/aviso-legal": {
    title: "Aviso legal y datos identificativos | Social Gym Calahorra",
    description:
      "Aviso legal de Social Gym: titularidad del sitio, datos identificativos, condiciones de uso y propiedad intelectual, conforme a la LSSI-CE vigente.",
    path: "/aviso-legal",
    primaryKeyword: "",
    secondaryKeywords: [],
  },
  "/privacidad": {
    title: "Política de privacidad y protección de datos | Social Gym",
    description:
      "Cómo trata Social Gym tus datos personales: finalidades, base legal, plazos de conservación y cómo ejercer tus derechos, conforme al RGPD y la LOPDGDD.",
    path: "/privacidad",
    primaryKeyword: "",
    secondaryKeywords: [],
  },
  "/cookies": {
    title: "Política de cookies y cómo configurarlas | Social Gym",
    description:
      "Qué cookies utiliza Social Gym, para qué sirven, cuánto duran y cómo aceptarlas, rechazarlas o configurarlas en cualquier momento desde el navegador.",
    path: "/cookies",
    primaryKeyword: "",
    secondaryKeywords: [],
  },
} satisfies Record<string, PageSeo>;

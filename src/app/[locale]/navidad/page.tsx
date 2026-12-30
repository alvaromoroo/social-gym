import { GoogleRatingBadge } from "@/components/ui/GoogleRatingBadge";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { CheckoutButton } from "@/components/conversion/CheckoutButton";
import styles from "@/components/conversion/Conversion.module.css";
import { LandingFooter } from "@/components/conversion/LandingFooter";
import { LandingHeader } from "@/components/conversion/LandingHeader";
import { pageSeo } from "@/content/seo";
import { Link } from "@/i18n/navigation";
import { buildMetadata } from "@/lib/seo/metadata";

import localStyles from "./Navidad.module.css";

const seo = pageSeo["/navidad"];

export const metadata: Metadata = {
  ...buildMetadata(seo),
  robots: { index: false, follow: false },
};

const highlights = [
  "Acceso completo a sala de musculación y fuerza",
  "Todas las clases dirigidas incluidas",
  "Zona oficial HYROX disponible desde el primer día",
  "Acceso rápido desde tu móvil, sin matrícula ni ataduras",
];

function getProofItems(locale: string) {
  if (locale === "en") {
    return [
      { value: "4.9/5", label: "★★★★★ on Google" },
      { value: "365 days", label: "Open every day of the year" },
      { value: "Unlimited classes", label: "All group classes and HYROX zone" },
    ];
  }
  return [
    { value: "4,9/5", label: "★★★★★ en Google" },
    { value: "365 días", label: "Abierto todos los días del año" },
    { value: "Clases ilimitadas", label: "Todas las clases dirigidas y zona HYROX" },
  ];
}

const faqs = [
  {
    q: "¿Cuándo empiezan a contar los 10 días?",
    a: "Desde el momento en que activas tu bono tras el pago. Puedes venir a entrenar hoy mismo.",
  },
  {
    q: "¿Están incluidas todas las clases dirigidas y la zona HYROX?",
    a: "Sí. Tu bono incluye acceso completo a la sala de musculación y fuerza, todas las clases dirigidas del horario y nuestra zona oficial HYROX.",
  },
  {
    q: "¿Necesito pasar por recepción para entrar?",
    a: "No hace falta esperar. Al completar el pago recibes las instrucciones para activar tu acceso directo desde el móvil.",
  },
  {
    q: "¿Puedo venir también en días festivos?",
    a: "Sí, Social Gym abre todos los días del año en C/ Viacampo 12, Calahorra, para que entrenes cuando te cuadre.",
  },
];

export default async function NavidadPage({
  params,
}: PageProps<"/[locale]/navidad">) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className={styles.page}>
      <LandingHeader />

      <section className={`${styles.shell} ${styles.hero}`}>
        <p className={styles.eyebrow}>Promo Navidad · Calahorra</p>
        <p className={styles.kicker}>C/ Viacampo 12 · Abierto todos los días</p>
        <h1 className={`${styles.title} ${localStyles.balanced}`}>
          ¿Vuelves a Calahorra por Navidad?{" "}
          <span className={styles.titleAccent}>No pierdas tu entreno.</span>
        </h1>
        <p className={`${styles.lead} ${localStyles.pretty}`}>
          Diez días completos consecutivos en Social Gym con sala, todas las clases dirigidas
          y zona oficial HYROX. Pago en 30 segundos y acceso desde tu móvil.
        </p>

        <article
          className={localStyles.heroCard}
          aria-labelledby="bono-navidad-titulo"
        >
          <div className={localStyles.heroCardTop}>
            <div>
              <p className={localStyles.heroCardBadge}>Todo incluido · <span className={localStyles.keep}>10 días</span></p>
              <h2 className={localStyles.heroCardTitle} id="bono-navidad-titulo">
                Bono Navidad<span className={localStyles.titleSep}> · </span><span className={localStyles.keep}>10 días</span>
              </h2>
            </div>
            <div className={localStyles.heroCardPriceWrap}>
              <span className={localStyles.heroCardPrice}>29&nbsp;€</span>
              <span className={localStyles.heroCardPriceNote}>
                IVA incluido · pago único
              </span>
            </div>
          </div>

          <ul className={localStyles.checklist}>
            {highlights.map((item) => (
              <li key={item} className={localStyles.checkItem}>
                <span className={localStyles.checkMark} aria-hidden="true">
                  ✓
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          <div className={localStyles.heroCardFooter}>
            <CheckoutButton
              productId="bono-navidad-10-dias"
              label="Empezar hoy"
              value={29}
              contentName="Bono Navidad · 10 días con clases"
              className={localStyles.heroCta}
            />
            <p className={localStyles.heroCardHint}>
              Pago seguro con tarjeta, Apple Pay o Google Pay. Sin matrícula ni
              ataduras.
            </p>
          </div>
        </article>

        <ul className={styles.trust}>
          <li>Pago seguro Stripe</li>
          <li>Apple Pay, Google Pay o tarjeta</li>
          <li>Alta al instante</li>
        </ul>

        <ul className={styles.proof}>
          {getProofItems(locale).map((item) => (
            (item.value.includes("★") || item.label.includes("★") || item.value.startsWith("4,9") || item.value.startsWith("4.9")) ? (
              <li key={item.label} className={styles.proofItem}>
                <GoogleRatingBadge size="sm" locale={item.value.includes(".") ? "en" : "es"} />
              </li>
            ) : (
            <li key={item.label} className={styles.proofItem}>
              <span className={styles.proofValue}>{item.value}</span>
              <span className={styles.proofLabel}>{item.label}</span>
            </li>
            )
          ))}
        </ul>
      </section>

      <section className={`${styles.section} ${styles.sectionAlt}`}>
        <div className={styles.shell}>
          <h2 className={`${styles.sectionTitle} ${localStyles.balanced}`}>¿Vienes menos días?</h2>
          <div className={localStyles.secondaryGrid}>
            <article className={localStyles.secondaryCard}>
              <div>
                <div className={localStyles.secondaryHead}>
                  <h3 className={localStyles.secondaryTitle}>Bono 1 día</h3>
                  <span className={localStyles.secondaryPrice}>9&nbsp;€</span>
                </div>
                <p className={localStyles.secondaryDesc}>
                  Un día completo de sala, clases dirigidas y zona HYROX.
                </p>
              </div>
              <CheckoutButton
                productId="bono-1-dia"
                label="Empezar hoy"
                value={9}
                contentName="Bono 1 día"
                className={localStyles.secondaryCta}
              />
            </article>

            <article className={localStyles.secondaryCard}>
              <div>
                <div className={localStyles.secondaryHead}>
                  <h3 className={localStyles.secondaryTitle}>Bono 5 accesos</h3>
                  <span className={localStyles.secondaryPrice}>25&nbsp;€</span>
                </div>
                <p className={localStyles.secondaryDesc}>
                  Cinco entradas sueltas para entrenar los días que te encajen.
                </p>
              </div>
              <CheckoutButton
                productId="bono-5-accesos"
                label="Empezar hoy"
                value={25}
                contentName="Bono 5 accesos"
                className={localStyles.secondaryCta}
              />
            </article>
          </div>

          <div className={localStyles.altaStrip}>
            <p>
              ¿Es tu primera vez? Date de alta en 1 minuto y llévate tu guía de
              bienvenida gratis.
            </p>
            <Link className={localStyles.altaLink} href="/alta">
              Darme de alta →
            </Link>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.shell}>
          <h2 className={styles.sectionTitle}>Dudas frecuentes</h2>
          <div className={styles.faq}>
            {faqs.map((item) => (
              <details key={item.q} className={styles.faqItem}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <LandingFooter />
    </div>
  );
}

import { GoogleRatingBadge } from "@/components/ui/GoogleRatingBadge";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { CheckoutButton } from "@/components/conversion/CheckoutButton";
import styles from "@/components/conversion/Conversion.module.css";
import { LandingFooter } from "@/components/conversion/LandingFooter";
import { LandingHeader } from "@/components/conversion/LandingHeader";
import { LandingMap } from "@/components/conversion/LandingMap";
import { conversion } from "@/content/conversion";
import { pageSeo } from "@/content/seo";
import { site } from "@/content/site";
import { buildMetadata } from "@/lib/seo/metadata";

const seo = pageSeo["/pase-prueba"];
const copy = conversion.trial;

export const metadata: Metadata = buildMetadata(seo);

export default async function PasePruebaPage({
  params,
}: PageProps<"/[locale]/pase-prueba">) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className={styles.page}>
      <LandingHeader />
      <section className={`${styles.shell} ${styles.hero}`}>
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <p className={styles.kicker}>{copy.kicker}</p>
        <h1 className={styles.title}>
          {copy.headline}
          <span className={styles.titleAccent}>{copy.headlineAccent}</span>
        </h1>
        <p className={styles.lead}>{copy.lead}</p>
        <div className={styles.heroRow}>
          <div className={styles.priceBlock}>
            <span className={styles.price}>{copy.price}</span>
            <span className={styles.priceNote}>{copy.priceNote}</span>
          </div>
          <div>
            <CheckoutButton
              productId="bono-1-dia"
              label={copy.cta}
              value={9}
              contentName="Bono 1 día"
            />
            <p className={styles.ctaHint}>{copy.ctaHint}</p>
          </div>
        </div>
        <ul className={styles.trust}>
          <li>Pago seguro Stripe</li>
          <li>Apple Pay, Google Pay o tarjeta</li>
          <li>Alta al instante</li>
        </ul>
        <ul className={styles.proof}>
          {copy.proof.map((item) => (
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

      <section className={styles.section}>
        <div className={styles.shell}>
          <h2 className={styles.sectionTitle}>{copy.includesTitle}</h2>
          <ul className={styles.list}>
            {copy.includes.map((item) => (
              <li key={item} className={styles.listItem}>
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={`${styles.section} ${styles.sectionAlt}`}>
        <div className={styles.shell}>
          <div className={styles.monthlyBand}>
            <h2>{copy.reverseTitle}</h2>
            <p className={styles.body}>{copy.reverseBody}</p>
            <CheckoutButton
              productId="mensual"
              label="Pasar a mensual"
              value={50}
              contentName="Cuota Mensual"
            />
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.shell}>
          <h2 className={styles.sectionTitle}>{copy.areaTitle}</h2>
          <p className={styles.body}>{copy.areaBody}</p>
          <p className={styles.body}>
            {`${site.address.street}, ${site.address.postalCode} ${site.address.locality}`}
          </p>
          <h3 className={styles.sectionTitle}>{copy.mapTitle}</h3>
          <LandingMap title="Mapa de Social Gym en Calahorra" />
        </div>
      </section>

      <section className={`${styles.section} ${styles.sectionAlt}`}>
        <div className={styles.shell}>
          <h2 className={styles.sectionTitle}>{copy.faqTitle}</h2>
          <div className={styles.faq}>
            {copy.faqs.map((item) => (
              <details key={item.q} className={styles.faqItem}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <div className={styles.sticky}>
        <div className={styles.stickyInner}>
          <strong>{copy.price}</strong>
          <CheckoutButton
            productId="bono-1-dia"
            label={copy.cta}
            value={9}
            contentName="Bono 1 día"
          />
        </div>
      </div>
      <LandingFooter />
    </div>
  );
}

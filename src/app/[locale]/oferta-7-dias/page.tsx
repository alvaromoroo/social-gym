import { GoogleRatingBadge } from "@/components/ui/GoogleRatingBadge";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { CheckoutButton } from "@/components/conversion/CheckoutButton";
import styles from "@/components/conversion/Conversion.module.css";
import { LandingFooter } from "@/components/conversion/LandingFooter";
import { LandingHeader } from "@/components/conversion/LandingHeader";
import { conversion } from "@/content/conversion";
import { pageSeo } from "@/content/seo";
import { buildMetadata } from "@/lib/seo/metadata";

const seo = pageSeo["/oferta-7-dias"];
const copy = conversion.week;

export const metadata: Metadata = buildMetadata(seo);

export default async function OfertaSieteDiasPage({
  params,
}: PageProps<"/[locale]/oferta-7-dias">) {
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
              productId="bono-7-dias"
              label={copy.cta}
              value={25}
              contentName="Bono 7 días"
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
          <h2 className={styles.sectionTitle}>{copy.townsTitle}</h2>
          <ul className={styles.towns}>
            {copy.towns.map((town) => (
              <li key={town} className={styles.town}>
                {town}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={styles.section}>
        <div className={styles.shell}>
          <div className={styles.monthlyBand}>
            <h2>{copy.upsellTitle}</h2>
            <p className={styles.body}>{copy.upsellBody}</p>
            <CheckoutButton
              productId="mensual"
              label="Pasar a mensual"
              value={50}
              contentName="Cuota Mensual"
            />
          </div>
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
            productId="bono-7-dias"
            label={copy.cta}
            value={25}
            contentName="Bono 7 días"
          />
        </div>
      </div>
      <LandingFooter />
    </div>
  );
}

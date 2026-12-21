import { PackIncludes } from "@/components/ui/PackIncludes";
import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { CheckoutButton } from "@/components/conversion/CheckoutButton";
import styles from "@/components/conversion/Conversion.module.css";
import { LandingFooter } from "@/components/conversion/LandingFooter";
import { LandingHeader } from "@/components/conversion/LandingHeader";
import { conversion } from "@/content/conversion";
import { pageSeo } from "@/content/seo";
import { catalog } from "@/lib/catalog";
import { buildMetadata } from "@/lib/seo/metadata";

const seo = pageSeo["/hyrox-programas"];
const copy = conversion.hyrox;
const products = catalog.filter((product) => product.id.startsWith("hyrox-"));

export const metadata: Metadata = buildMetadata(seo);

export default async function HyroxProgramasPage({
  params,
}: PageProps<"/[locale]/hyrox-programas">) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <div className={`${styles.page} ${styles.pageHyrox}`}>
      <LandingHeader hyrox />
      <section className={`${styles.shell} ${styles.hero}`}>
        <p className={styles.eyebrow}>{copy.eyebrow}</p>
        <p className={styles.kicker}>{copy.kicker}</p>
        <h1 className={styles.title}>
          {copy.headline}
          <span className={styles.titleAccent}>{copy.headlineAccent}</span>
        </h1>
        <p className={styles.lead}>{copy.lead}</p>
        <p className={styles.seal}>{copy.seal}</p>
        <p className={styles.ctaHint}>{copy.ctaHint}</p>
        <ul className={styles.trust}>
          <li>Pago seguro Stripe</li>
          <li>Apple Pay, Google Pay o tarjeta</li>
          <li>Descarga inmediata</li>
        </ul>
      </section>

      <section className={styles.section}>
        <div className={styles.shell}>
          <h2 className={styles.sectionTitle}>{copy.productsTitle}</h2>
          <div className={styles.productGrid}>
            {products.map((product) => (
              <article key={product.id} className={styles.card}>
                <h3>{product.name}</h3>
                {"includes" in product && product.includes ? <PackIncludes items={product.includes} /> : <p className={styles.body}>{product.description}</p>}
                <p className={styles.price}>
                  {`${String(product.amountCents / 100)} €`}
                </p>
                <CheckoutButton
                  productId={product.id}
                  label="Empezar hoy"
                  value={product.amountCents / 100}
                  contentName={product.name}
                />
              </article>
            ))}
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
      <LandingFooter />
    </div>
  );
}

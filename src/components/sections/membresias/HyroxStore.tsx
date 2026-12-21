import { PackIncludes } from "@/components/ui/PackIncludes";
import type { ReactElement } from "react";

import { CheckoutButton } from "@/components/conversion/CheckoutButton";
import { Link } from "@/i18n/navigation";
import { catalog } from "@/lib/catalog";

import styles from "./Membresias.module.css";

const products = catalog.filter((product) => product.id.startsWith("hyrox-"));

export function HyroxStore(): ReactElement {
  return (
    <section
      className={`${styles.section} ${styles.sectionRule}`}
      id="hyrox-programas"
      aria-labelledby="programas-hyrox"
    >
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle} id="programas-hyrox">
          Programas HYROX
        </h2>
        <span className={styles.sectionMeta}>
          Centro Oficial · venta a toda España
        </span>
      </div>
      <p className={styles.storeLead}>
        Plan de 8 semanas, guía de estrategia y pack completo. Pagas online y
        descargas al momento, vivas donde vivas.
      </p>
      <ul className={styles.planGrid}>
        {products.map((product) => (
          <li key={product.id} className={styles.plan}>
            <div className={styles.planTop}>
              <div>
                <span className={styles.planIndex}>HYROX digital</span>
                <span className={styles.planDuration}>{product.name}</span>
              </div>
            </div>
            <p className={styles.planPrice}>
              <span>{`${String(product.amountCents / 100)} €`}</span>
            </p>
            {"includes" in product && product.includes ? <PackIncludes items={product.includes} tone="dark" /> : <p className={styles.planPitch}>{product.description}</p>}
            <CheckoutButton
              productId={product.id}
              label="Empezar hoy"
              className={styles.planAction}
              value={product.amountCents / 100}
              contentName={product.name}
            />
          </li>
        ))}
      </ul>
      <p className={styles.footnote}>
        <Link href="/hyrox-programas">Ver la tienda HYROX completa →</Link>
      </p>
    </section>
  );
}

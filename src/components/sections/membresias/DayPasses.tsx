import type { ReactElement } from "react";

import { CheckoutButton } from "@/components/conversion/CheckoutButton";
import { dayPasses } from "@/content/conversion";
import { Link } from "@/i18n/navigation";
import { checkoutMode } from "@/lib/checkout-mode";

import styles from "./Membresias.module.css";
import { revealDelay } from "./reveal";

export function DayPasses(): ReactElement {
  const mode = checkoutMode();

  return (
    <section
      className={`${styles.section} ${styles.sectionRule}`}
      id="bonos"
      aria-labelledby="bonos-de-acceso"
    >
      <div className={styles.sectionHead}>
        <h2 className={styles.sectionTitle} id="bonos-de-acceso" data-rv>
          Bonos y pases online
        </h2>
        <span className={styles.sectionMeta} data-rv style={revealDelay(120)}>
          Prueba el club sin cuota
        </span>
      </div>

      <ul className={styles.planGrid}>
        {dayPasses.map((pass, i) => (
          <li
            key={pass.id}
            className={styles.plan}
            data-rv
            style={revealDelay(i * 90)}
          >
            <div className={styles.planTop}>
              <div>
                <span className={styles.planIndex}>
                  {`${String(i + 1).padStart(2, "0")} · ${pass.name}`}
                </span>
                <span className={styles.planDuration}>{pass.note}</span>
              </div>
            </div>
            <p className={styles.planPrice}>
              <span>{pass.price}</span>
            </p>
            {mode === "stripe" ? (
              <CheckoutButton
                productId={pass.id}
                label={`Comprar ${pass.name.toLowerCase()}`}
                className={styles.planAction}
                contentName={pass.name}
              />
            ) : (
              <Link className={styles.planAction} href="/pase-prueba">
                Ver el pase de prueba
              </Link>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

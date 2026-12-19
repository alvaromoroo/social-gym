import type { ReactElement } from "react";

import { CheckoutButton } from "@/components/conversion/CheckoutButton";
import { conversion, dayPasses } from "@/content/conversion";
import { plans } from "@/content/plans";
import { Link } from "@/i18n/navigation";
import { catalog, type CatalogProductId } from "@/lib/catalog";

import styles from "./HomePay.module.css";

const monthly = plans[0];
const otherPlans = plans.filter((plan) => plan.slug !== "mensual");
const hyrox = catalog.filter((product) => product.type === "digital");

export function HomePay(): ReactElement {
  const copy = conversion.home;

  return (
    <section className={styles.pay} id="pagos" aria-labelledby="pagos-titulo">
      <div className={styles.shell}>
        <p className={styles.kicker}>{copy.kicker}</p>
        <h1 className={styles.title} id="pagos-titulo">
          {copy.title}
        </h1>
        <p className={styles.lead}>{copy.lead}</p>

        <article className={styles.featured}>
          <div>
            <p className={styles.badge}>{copy.monthlyBadge}</p>
            <h2>{monthly?.name ?? "Mensual"}</h2>
            <p className={styles.price}>
              50 €<span>al mes · automática</span>
            </p>
            <ul className={styles.points}>
              {copy.monthlyPoints.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </div>
          <div>
            <CheckoutButton
              productId="mensual"
              label={copy.monthlyCta}
              className={styles.cta}
              value={50}
              contentName="Cuota Mensual"
            />
            <p className={styles.hint}>{copy.monthlyHint}</p>
          </div>
        </article>

        <ul className={styles.trust}>
          {copy.trust.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>

        <h2 className={styles.blockTitle}>{copy.passesTitle}</h2>
        <div className={styles.grid}>
          {dayPasses.map((pass) => (
            <article key={pass.id} className={styles.card}>
              <h3>{pass.name}</h3>
              <p className={styles.cardPrice}>{pass.price}</p>
              <p className={styles.cardNote}>{pass.note}</p>
              <CheckoutButton
                productId={pass.id}
                label={`Pagar ${pass.price}`}
                className={styles.cardCta}
                contentName={pass.name}
              />
            </article>
          ))}
        </div>

        <h2 className={styles.blockTitle}>{copy.plansTitle}</h2>
        <div className={styles.grid}>
          {otherPlans.map((plan) => (
            <article key={plan.slug} className={styles.card}>
              <h3>{plan.name}</h3>
              <p className={styles.cardPrice}>{`${String(plan.price)} €`}</p>
              <p className={styles.cardNote}>{plan.periodLabel}</p>
              <CheckoutButton
                productId={plan.slug as CatalogProductId}
                label={`Pagar ${String(plan.price)} €`}
                className={styles.cardCta}
                value={plan.price ?? 0}
                contentName={plan.name}
              />
            </article>
          ))}
        </div>

        <div className={styles.hyrox}>
          <p className={styles.hyroxKicker}>{copy.hyroxKicker}</p>
          <h2>{copy.hyroxTitle}</h2>
          <p>{copy.hyroxLead}</p>
          <div className={styles.hyroxGrid}>
            {hyrox.map((product) => (
              <article key={product.id} className={styles.hyroxCard}>
                <div>
                  <strong>{product.name}</strong>
                  <span>{`${String(product.amountCents / 100)} € · descarga inmediata`}</span>
                </div>
                <CheckoutButton
                  productId={product.id}
                  label={`Comprar · ${String(product.amountCents / 100)} €`}
                  className={styles.hyroxCta}
                  value={product.amountCents / 100}
                  contentName={product.name}
                />
              </article>
            ))}
          </div>
        </div>

        <Link className={styles.more} href="/membresias">
          {copy.more}
        </Link>
      </div>
    </section>
  );
}

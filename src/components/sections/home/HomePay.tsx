import type { ReactElement } from "react";

import { HyroxWordmark } from "@/components/brand/HyroxWordmark";
import { CheckoutButton } from "@/components/conversion/CheckoutButton";
import { conversion, dayPasses } from "@/content/conversion";
import { Link } from "@/i18n/navigation";
import { catalog } from "@/lib/catalog";

import styles from "./HomePay.module.css";

const homePasses = dayPasses.filter(
  (pass) =>
    pass.id === "bono-1-dia" ||
    pass.id === "bono-7-dias" ||
    pass.id === "bono-5-accesos",
);

const hyroxOrder = [
  "hyrox-plan-8-semanas",
  "hyrox-guia-estrategia",
  "hyrox-pack-completo",
] as const;

const hyroxProducts = hyroxOrder
  .map((id) => catalog.find((product) => product.id === id))
  .filter((product) => product !== undefined);

export function HomePay(): ReactElement {
  const copy = conversion.home;

  return (
    <section className={styles.pay} id="pagos" aria-labelledby="pagos-titulo">
      <div className={styles.shell}>
        <p className={styles.kicker}>{copy.kicker}</p>
        <h1 className={styles.title} id="pagos-titulo">
          {copy.passesTitle}
        </h1>
        <p className={styles.lead}>{copy.lead}</p>

        <ul className={styles.trust}>
          {copy.trust.map((row) => (
            <li key={row.join("-")} className={styles.trustRow}>
              {row.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </li>
          ))}
        </ul>

        <div className={styles.grid}>
          {homePasses.map((pass) => (
            <article key={pass.id} className={styles.card}>
              <h2>{pass.name}</h2>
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

        <Link className={styles.more} href="/membresias">
          {copy.more}
        </Link>

        <div className={styles.hyrox} id="hyrox-programas">
          <div className={styles.hyroxHead}>
            <div>
              <p className={styles.hyroxKicker}>{copy.hyroxKicker}</p>
              <p className={styles.hyroxMeta}>{copy.hyroxMeta}</p>
              <h2>{copy.hyroxTitle}</h2>
              <p className={styles.hyroxLead}>{copy.hyroxLead}</p>
            </div>
            <HyroxWordmark className={styles.hyroxLogo} />
          </div>

          <div className={styles.hyroxGrid}>
            {hyroxProducts.map((product) => {
              const euros = product.amountCents / 100;
              return (
                <article key={product.id} className={styles.hyroxCard}>
                  <p className={styles.hyroxIndex}>HYROX // DIGITAL</p>
                  <h3>{product.name}</h3>
                  <p className={styles.hyroxPrice}>{`${String(euros)} €`}</p>
                  <CheckoutButton
                    productId={product.id}
                    label={`COMPRAR · ${String(euros)} €`}
                    className={styles.hyroxCta}
                    value={euros}
                    contentName={product.name}
                  />
                </article>
              );
            })}
          </div>

          <Link className={styles.hyroxMore} href="/hyrox-programas">
            {copy.hyroxMore}
          </Link>
        </div>
      </div>
    </section>
  );
}

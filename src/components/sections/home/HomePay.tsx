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
  "hyrox-alimentacion",
  "hyrox-guia-estrategia",
  "hyrox-pack-completo",
] as const;

const hyroxProducts = hyroxOrder
  .map((id) => catalog.find((product) => product.id === id))
  .filter((product) => product !== undefined);

const onlineOrder = [
  "plan-fuerza-8-semanas",
  "plan-perdida-peso-8-semanas",
  "pack-completo-online",
] as const;

const onlineProducts = onlineOrder
  .map((id) => catalog.find((product) => product.id === id))
  .filter((product) => product !== undefined);

const coachProduct = catalog.find((product) => product.id === "coach-online");

const coachHighlights = [
  "Todos los PDF personalizados para ti desde el día 1 y actualizados cada mes (valorados en 49 €)",
  "Plan actualizado cada mes según tu evolución y resultados",
  "Seguimiento semanal para ver cómo vas y si estás a gusto",
  "Resolución de dudas diarias por WhatsApp con tu entrenador",
  "Entreno y alimentación adaptados a tu objetivo y horario",
  "2 días gratis con tarjeta; cancela cuando quieras desde tu cuenta",
];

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
                  <p className={styles.hyroxDesc}>{product.description}</p>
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

        <div className={styles.online} id="programas-online">
          <p className={styles.kicker}>{copy.onlineKicker}</p>
          <h2 className={styles.onlineTitle}>{copy.onlineTitle}</h2>
          <p className={styles.onlineLead}>{copy.onlineLead}</p>

          <div className={styles.onlineGrid}>
            {onlineProducts.map((product) => {
              const euros = product.amountCents / 100;
              const isPack = product.id === "pack-completo-online";
              return (
                <article
                  key={product.id}
                  className={
                    isPack
                      ? `${styles.onlineCard} ${styles.onlineCardFeatured}`
                      : styles.onlineCard
                  }
                >
                  <p className={styles.onlineBadge}>
                    {isPack
                      ? "Todos los PDFs · Mejor precio"
                      : "Descarga PDF inmediata"}
                  </p>
                  <h3>{product.name}</h3>
                  <p className={styles.onlinePrice}>{`${String(euros)} €`}</p>
                  <p className={styles.onlineDesc}>{product.description}</p>
                  <CheckoutButton
                    productId={product.id}
                    label={`Comprar · ${String(euros)} €`}
                    className={styles.cardCta}
                    value={euros}
                    contentName={product.name}
                  />
                </article>
              );
            })}
          </div>

          {coachProduct !== undefined ? (
            <article className={styles.coachCard} id="coach-online">
              <div className={styles.coachMain}>
                <p className={styles.coachBadge}>
                  La opción más rentable · Todo incluido por menos de 1 €/día
                </p>
                <h3>{coachProduct.name}</h3>
                <p className={styles.coachDesc}>{coachProduct.description}</p>
                <ul className={styles.coachList}>
                  {coachHighlights.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>
              <div className={styles.coachAside}>
                <p className={styles.coachPrice}>
                  {"9,99 €"}
                  <span>el primer mes</span>
                </p>
                <p className={styles.coachNote}>
                  2 días gratis, después 9,99 € el primer mes y 29,99 €/mes. Cancela cuando quieras desde tu cuenta. Oferta por tiempo limitado.
                </p>
                <CheckoutButton
                  productId={coachProduct.id}
                  label="Empezar con mi Coach · 29,99 €/mes"
                  className={styles.cardCta}
                  value={coachProduct.amountCents / 100}
                  contentName={coachProduct.name}
                />
              </div>
            </article>
          ) : null}
        </div>
      </div>
    </section>
  );
}

import type { ReactElement } from "react";

import { HyroxWordmark } from "@/components/brand/HyroxWordmark";
import { CheckoutButton } from "@/components/conversion/CheckoutButton";
import { conversion, dayPasses } from "@/content/conversion";
import { Link } from "@/i18n/navigation";
import { catalog } from "@/lib/catalog";

import { CoachStickyBar } from "./CoachStickyBar";
import { PlanSelector, type PlanOption } from "./PlanSelector";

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

const packProduct = catalog.find(
  (product) => product.id === "pack-completo-online",
);

const planOptions: PlanOption[] = [
  { id: "plan-fuerza-8-semanas", label: "Fuerza" },
  { id: "plan-perdida-peso-8-semanas", label: "Pérdida de peso" },
].flatMap(({ id, label }) => {
  const product = catalog.find((item) => item.id === id);
  return product === undefined
    ? []
    : [
        {
          id: product.id,
          label,
          name: product.name,
          description: product.description,
          amountCents: product.amountCents,
        },
      ];
});

const coachProduct = catalog.find((product) => product.id === "coach-online");

const coachGoals = [
  "Perder peso",
  "Ganar fuerza",
  "Ponerte en forma",
  "HYROX (opcional)",
];

const coachEveryday = [
  "Plan de Fuerza · 8 Semanas",
  "Plan Pérdida de Peso · 8 Semanas",
];

const coachPrograms = [
  "Alimentación para competir",
  "Plan oficial de 8 semanas (Open, Pro y Parejas)",
  "Guía de estrategia, ritmos y transiciones",
  "Simulacro de competición",
];

const coachExtras = [
  "Todos los planes personalizados para ti desde el día 1",
  "Plan actualizado cada mes según tu evolución y resultados",
  "Entreno y alimentación adaptados a tu objetivo y horario",
  "Dudas resueltas por WhatsApp con tu entrenador, a cualquier hora",
];

export function HomePay(): ReactElement {
  const copy = conversion.home;

  return (
    <section className={styles.pay} id="pagos" aria-labelledby="pagos-titulo">
      <div className={styles.shell}>
        <p className={styles.kicker}>{copy.kicker}</p>
        <h1 className={styles.title} id="pagos-titulo">
          Elige cómo quieres entrenar
        </h1>
        <p className={styles.lead}>
          Entrena con tu coach personal o prueba el club con un bono. Pago
          seguro con tarjeta, Apple Pay o Google Pay.
        </p>

        <ul className={styles.trust}>
          {copy.trust.map((row) => (
            <li key={row.join("-")} className={styles.trustRow}>
              {row.map((item) => (
                <span key={item}>{item}</span>
              ))}
            </li>
          ))}
        </ul>

        {coachProduct !== undefined ? (
          <article
            className={styles.coachHero}
            id="coach-online"
            aria-labelledby="coach-online-titulo"
          >
            <p className={styles.coachRibbon}>Recomendado · Más completo</p>
            <div className={styles.coachGrid}>
              <div className={styles.coachMain}>
                <p className={styles.coachEyebrow}>
                  Tu entrenador personal · Marcos
                </p>
                <h2 id="coach-online-titulo">{coachProduct.name}</h2>
                <p className={styles.coachDesc}>
                  Perder peso, ganar fuerza o ponerte en forma a tu ritmo, con
                  un entrenador de verdad a tu lado cada día.
                </p>

                <fieldset className={styles.coachGoals}>
                  <legend>Tú eliges tu objetivo</legend>
                  {coachGoals.map((goal, i) => (
                    <label key={goal}>
                      <input
                        type="radio"
                        name="coach-objetivo"
                        value={goal}
                        defaultChecked={i === 0}
                      />
                      <span>{goal}</span>
                    </label>
                  ))}
                </fieldset>

                <div className={styles.coachService}>
                  <p className={styles.coachServiceTitle}>
                    Servicio personalizado 24/7 por WhatsApp
                  </p>
                  <p className={styles.coachServiceText}>
                    con seguimiento diario de tu entrenador
                  </p>
                </div>

                <p className={styles.coachListTitle}>
                  Incluye todos los planes de esta página
                </p>
                <ul className={styles.coachList}>
                  {coachEveryday.map((item) => (
                    <li key={item}>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
                <p className={styles.coachHyroxNote}>
                  Y si algún día te animas con HYROX, también lo preparamos
                  contigo:
                </p>
                <ul className={styles.coachList}>
                  {coachPrograms.map((item) => {
                    const cut = item.indexOf(" (");
                    return (
                      <li key={item}>
                        <span>
                          {cut === -1 ? (
                            item
                          ) : (
                            <>
                              {item.slice(0, cut)}
                              <span style={{ display: "block" }}>
                                {item.slice(cut + 1)}
                              </span>
                            </>
                          )}
                        </span>
                      </li>
                    );
                  })}
                </ul>

                <p className={styles.coachListTitle}>Y además</p>
                <ul className={styles.coachList}>
                  {coachExtras.map((item) => (
                    <li key={item}>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className={styles.coachAside} id="coach-precio">
                <p className={styles.coachTrial}>Prueba gratis</p>
                <p className={styles.coachPriceBlock}>
                  <span className={styles.coachPriceRow}>
                    <s className={styles.coachPriceAmount}>{"9,99\u00a0€"}</s>
                  </span>
                  <span className={styles.coachPriceLabel}>primer mes</span>
                </p>
                <CheckoutButton
                  productId={coachProduct.id}
                  label="Empezar mi prueba gratis"
                  className={styles.coachCta}
                  value={coachProduct.amountCents / 100}
                  contentName={coachProduct.name}
                />
                <p className={styles.coachNote}>
                  Con tarjeta. Cancela cuando quieras desde tu cuenta. Oferta
                  por tiempo limitado.
                </p>
              </div>
            </div>
            <CoachStickyBar
              productId={coachProduct.id}
              contentName={coachProduct.name}
              value={coachProduct.amountCents / 100}
            />
          </article>
        ) : null}

        <h2 className={styles.passesTitle}>{copy.passesTitle}</h2>
        <div className={styles.grid}>
          {homePasses.map((pass) => (
            <article key={pass.id} className={styles.card}>
              <h2>{pass.name}</h2>
              <p className={styles.cardPrice}>{pass.price}</p>
              <p className={styles.cardNote}>{pass.note}</p>
              <CheckoutButton
                productId={pass.id}
                label="Empezar hoy"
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
                    label="Empezar hoy"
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
            <PlanSelector options={planOptions} />
            {packProduct !== undefined ? (
              <article
                className={`${styles.onlineCard} ${styles.onlineCardFeatured}`}
              >
                <p className={styles.onlineBadge}>
                  Todos los planes · Mejor precio
                </p>
                <h3>{packProduct.name}</h3>
                <p className={styles.onlinePrice}>
                  {`${String(packProduct.amountCents / 100)}\u00a0€`}
                </p>
                <p className={styles.onlineDesc}>{packProduct.description}</p>
                <CheckoutButton
                  productId={packProduct.id}
                  label="Empezar hoy"
                  className={styles.cardCta}
                  value={packProduct.amountCents / 100}
                  contentName={packProduct.name}
                />
              </article>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}

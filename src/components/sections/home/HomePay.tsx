import { PackIncludes } from "@/components/ui/PackIncludes";
import { GoogleRatingBadge } from "@/components/ui/GoogleRatingBadge";
import type { ReactElement } from "react";

import { HyroxWordmark } from "@/components/brand/HyroxWordmark";
import { CheckoutButton } from "@/components/conversion/CheckoutButton";
import { conversion, dayPasses } from "@/content/conversion";
import { Link } from "@/i18n/navigation";
import { catalog } from "@/lib/catalog";
import { COACH_ONLINE_ENABLED, DIGITAL_PROGRAMS_ENABLED } from "@/lib/features";

import { CoachStickyBar } from "./CoachStickyBar";
import { PlanSelector, type PlanOption } from "./PlanSelector";

import styles from "./HomePay.module.css";

const homePasses = dayPasses.filter(
  (pass) =>
    pass.id === "bono-1-dia" ||
    pass.id === "bono-7-dias" ||
    pass.id === "bono-5-accesos" ||
    pass.id === "bono-15-accesos",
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

const coachProduct =
  DIGITAL_PROGRAMS_ENABLED && COACH_ONLINE_ENABLED
    ? catalog.find((product) => product.id === "coach-online")
    : undefined;

const coachGoals = ["Perder peso", "Ganar fuerza", "Ponerte en forma"];

const coachGeneral = [
  "Rutinas adaptadas a tu horario y al material que tengas",
  "Alimentación práctica, sin dietas imposibles",
  "Plan de Fuerza · 8 Semanas",
  "Plan Pérdida de Peso · 8 Semanas",
  "Plan actualizado cada mes según tu evolución",
];

const coachHyroxItems = [
  "Entrenos específicos de HYROX, semana a semana",
  "Fuerza aplicada a las 8 estaciones (trineos, wall balls, remo, ski, burpees y zancadas)",
  "Carrera, series de ritmo y transiciones corriendo con fatiga",
  "Estrategia de competición y alimentación para llegar fuerte",
  "Todos los planes HYROX (Open, Pro y Parejas)",
];

function renderItem(item: string): ReactElement {
  const cut = item.indexOf(" (");
  return (
    <li key={item}>
      <span>
        {cut === -1 ? (
          item
        ) : (
          <>
            {item.slice(0, cut)}
            <span className={styles.coachParen}>{item.slice(cut + 1)}</span>
          </>
        )}
      </span>
    </li>
  );
}

export function HomePay(): ReactElement {
  const copy = conversion.home;

  return (
    <section className={styles.pay} id="pagos" aria-labelledby="pagos-titulo">
      <div className={styles.shell}>
        <p className={styles.kicker}>{copy.kicker}</p>
        <h1 className={styles.title} id="pagos-titulo">
          {DIGITAL_PROGRAMS_ENABLED
            ? "Elige cómo quieres entrenar"
            : copy.title}
        </h1>
        <p className={styles.lead}>
          {DIGITAL_PROGRAMS_ENABLED
            ? COACH_ONLINE_ENABLED
              ? "Entrena con tu coach personal o prueba el club con un bono. Pago seguro con tarjeta, Apple Pay o Google Pay."
              : "Elige tu cuota mensual, prueba el club con un bono o empieza tu plan de entrenamiento. Pago seguro con tarjeta, Apple Pay o Google Pay."
            : copy.lead}
        </p>
        <p style={{ marginTop: 12, fontSize: 14, color: "#3a3d45" }}>
          ¿Primera vez en Social Gym Fitness Club?{" "}
          <Link
            href="/primera-visita"
            style={{
              color: "#6E4BF0",
              fontWeight: 700,
              textDecoration: "underline",
            }}
          >
            Prueba tu{" "}
            <span style={{ whiteSpace: "nowrap" }}>{"1ª\u00a0visita"}</span> por{" "}
            <span style={{ whiteSpace: "nowrap" }}>{"2,99\u00a0€"}</span> (solo
            online) +{" "}
            <span style={{ whiteSpace: "nowrap" }}>{"2º\u00a0día"}</span> o
            clase gratis
          </Link>
        </p>

        <ul className={styles.trust}>
          {copy.trust.map((row) => (
            <li key={row.join("-")} className={styles.trustRow}>
              {row.map((item) =>
                item.includes("★") ? (
                  <GoogleRatingBadge key={item} size="sm" />
                ) : (
                  <span key={item}>{item}</span>
                ),
              )}
            </li>
          ))}
        </ul>

        <div className={styles.altaBanner}>
          <div className={styles.altaBannerCopy}>
            <p className={styles.altaBannerEyebrow}>Nuevos socios · 1 minuto</p>
            <p className={styles.altaBannerTitle}>
              ¿Eres nuevo en Social Gym? Date de alta en 1 minuto
            </p>
            <p className={styles.altaBannerDesc}>
              Crea tu ficha de socio online, recibe tu acceso QR y entra en el
              sorteo mensual del club.
            </p>
          </div>
          <div className={styles.altaBannerActions}>
            <Link className={styles.altaBannerBtn} href="/alta">
              Darme de alta
            </Link>
            <a className={styles.altaBannerSecondary} href="#planes">
              Ver cuotas
            </a>
          </div>
        </div>

        {COACH_ONLINE_ENABLED && coachProduct !== undefined ? (
          <div className={styles.coachStack}>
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
                    Pierde peso, gana fuerza o ponte en forma a tu ritmo, con un
                    entrenador de verdad a tu lado cada día.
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
                      Seguimiento diario 24/7 por WhatsApp
                    </p>
                    <p className={styles.coachServiceText}>
                      Marcos te acompaña cada día y resuelve tus dudas
                    </p>
                  </div>
                  <p className={styles.coachListTitle}>Qué incluye</p>
                  <ul className={styles.coachList}>
                    {coachGeneral.map(renderItem)}
                  </ul>
                </div>
                <div className={styles.coachAside} id="coach-precio">
                  <p className={styles.coachTrial}>Prueba gratis</p>
                  <p className={styles.coachPriceBlock}>
                    <s className={styles.coachPriceAmount}>{"9,99\u00a0€"}</s>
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
                    Con tarjeta. Cancela cuando quieras desde tu cuenta.
                  </p>
                </div>
              </div>
            </article>

            <article
              className={`${styles.coachHero} ${styles.coachHyrox}`}
              id="coach-hyrox"
              aria-labelledby="coach-hyrox-titulo"
            >
              <p className={styles.coachRibbon}>Para competir</p>
              <div className={styles.coachGrid}>
                <div className={styles.coachMain}>
                  <p className={styles.coachEyebrow}>
                    Open · Pro · Parejas · Marcos
                  </p>
                  <h2 id="coach-hyrox-titulo">Coach Online HYROX</h2>
                  <p className={styles.coachDesc}>
                    Tu preparación completa para competir en HYROX, con un
                    entrenador que ajusta cada semana contigo.
                  </p>
                  <div className={styles.coachService}>
                    <p className={styles.coachServiceTitle}>
                      Seguimiento diario 24/7 por WhatsApp
                    </p>
                    <p className={styles.coachServiceText}>
                      Marcos revisa tus marcas y ajusta el plan
                    </p>
                  </div>
                  <p className={styles.coachListTitle}>Qué incluye</p>
                  <ul className={styles.coachList}>
                    {coachHyroxItems.map(renderItem)}
                  </ul>
                </div>
                <div className={styles.coachAside}>
                  <p className={styles.coachTrial}>Prueba gratis</p>
                  <p className={styles.coachPriceBlock}>
                    <s className={styles.coachPriceAmount}>{"9,99\u00a0€"}</s>
                    <span className={styles.coachPriceLabel}>primer mes</span>
                  </p>
                  <CheckoutButton
                    productId={coachProduct.id}
                    label="Empezar mi prueba gratis"
                    className={styles.coachCta}
                    value={coachProduct.amountCents / 100}
                    contentName="Coach Online HYROX"
                  />
                  <p className={styles.coachNote}>
                    Con tarjeta. Cancela cuando quieras desde tu cuenta.
                  </p>
                </div>
              </div>
            </article>
            <CoachStickyBar
              productId={coachProduct.id}
              contentName={coachProduct.name}
              value={coachProduct.amountCents / 100}
            />
          </div>
        ) : null}

        <h2 className={styles.passesTitle}>{copy.passesTitle}</h2>
        <div className={`${styles.grid} ${styles.gridFour}`}>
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

        {DIGITAL_PROGRAMS_ENABLED ? (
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
                    <p
                      className={styles.hyroxPrice}
                    >{`${String(euros)}\u00a0€`}</p>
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
        ) : null}

        {DIGITAL_PROGRAMS_ENABLED ? (
          <div className={styles.online} id="programas-online">
            <p className={styles.kicker}>{copy.onlineKicker}</p>
            <h2 className={styles.onlineTitle}>{copy.onlineTitle}</h2>
            <p className={styles.onlineLead}>
              {COACH_ONLINE_ENABLED
                ? copy.onlineLead
                : "Planes estructurados para empezar hoy mismo desde cualquier punto de España."}
            </p>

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
                  {packProduct.includes ? (
                    <PackIncludes items={packProduct.includes} />
                  ) : (
                    <p className={styles.onlineDesc}>
                      {packProduct.description}
                    </p>
                  )}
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
        ) : null}
      </div>
    </section>
  );
}

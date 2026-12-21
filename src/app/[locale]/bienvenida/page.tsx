import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import styles from "@/components/sections/bienvenida/Bienvenida.module.css";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageSeo } from "@/content/seo";
import { Link } from "@/i18n/navigation";
import {
  buildBreadcrumbs,
  buildPageGraph,
  buildWebPage,
} from "@/lib/seo/json-ld";
import { buildMetadata } from "@/lib/seo/metadata";
import { WELCOME_GIFT_FILE_PATH } from "@/lib/welcome-email";

const seo = pageSeo["/bienvenida"];

export const metadata: Metadata = buildMetadata(seo);

export default async function BienvenidaPage({
  params,
}: PageProps<"/[locale]/bienvenida">) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <>
      <JsonLd
        data={buildPageGraph([
          buildWebPage(seo.path, seo.title, seo.description),
          buildBreadcrumbs([{ name: "Guía de bienvenida", path: seo.path }]),
        ])}
      />
      <section className={styles.page} aria-labelledby="bienvenida-titulo">
        <div className={styles.shell}>
          <header className={styles.hero}>
            <p className={styles.kicker}>
              Regalo de bienvenida · Social Gym Calahorra
            </p>
            <h1 className={styles.title} id="bienvenida-titulo">
              Guía de Inicio · Tus Primeros 14 Días
            </h1>
            <p className={styles.lead}>
              Guarda tu guía en el móvil para entrenar con cabeza desde el día
              uno: plan semanal sin agujetas imposibles, tres rutinas listas
              para sala (con Mini-HYROX incluido) y guía práctica de
              alimentación real.
            </p>
            <div className={styles.actions}>
              <a
                className={styles.primaryBtn}
                href={WELCOME_GIFT_FILE_PATH}
                download="Guia-Inicio-Social-Gym-14-Dias.pdf"
              >
                Descargar tu guía en el móvil
              </a>
              <Link className={styles.secondaryBtn} href="/empezar">
                Elegir mi cuota o bono
              </Link>
            </div>
          </header>

          <section className={styles.section} aria-labelledby="plan-14-titulo">
            <p className={styles.sectionKicker}>01 · Hoja de ruta</p>
            <h2 className={styles.sectionTitle} id="plan-14-titulo">
              Plan semanal de 14 días (3 días/semana)
            </h2>
            <p className={styles.sectionLead}>
              Semana 1 a esfuerzo cómodo-retador (RPE 7/10, guardando 3
              repeticiones en reserva) para aprender técnica sin agujetas
              imposibles. Semana 2 a RPE 8/10 subiendo ligeramente peso o
              volumen.
            </p>
            <div className={styles.grid3}>
              <article className={styles.card}>
                <p className={styles.cardMeta}>Lunes · Rutina A</p>
                <h3 className={styles.cardTitle}>Fuerza base y tonificación</h3>
                <ul className={styles.list}>
                  <li>Prensa o Sentadilla Goblet · 3×10–12</li>
                  <li>Press pecho máquina/mancuernas · 3×10–12</li>
                  <li>Remo en polea baja · 3×10–12</li>
                  <li>Peso muerto rumano · 3×10</li>
                  <li>Press hombro + Plancha y Dead Bug · 3 series</li>
                </ul>
              </article>

              <article className={styles.card}>
                <p className={styles.cardMeta}>Miércoles · Rutina B</p>
                <h3 className={styles.cardTitle}>Circuito quema grasa (35&apos;)</h3>
                <ul className={styles.list}>
                  <li>Formato 40&quot; trabajo / 20&quot; cambio (3–4 vueltas)</li>
                  <li>1. Remo Ergómetro o BikeErg</li>
                  <li>2. Kettlebell Swing o Sentadilla</li>
                  <li>3. Flexiones (suelo o cajón)</li>
                  <li>4. Zancadas atrás · 5. Battle Ropes / Climbers</li>
                </ul>
              </article>

              <article className={styles.card}>
                <p className={styles.cardMeta}>Viernes · Rutina C</p>
                <h3 className={styles.cardTitle}>Mini-HYROX o clase dirigida</h3>
                <ul className={styles.list}>
                  <li>4 bloques combinando 400 m cardio + estación</li>
                  <li>SkiErg, Empuje de trineo, Remo, Farmer + Wall Balls</li>
                  <li>Cargas adaptadas a Nivel Inicio y Medio</li>
                  <li>O prueba una clase: HYROX, Boxeo, ATHX o Pilates</li>
                </ul>
              </article>
            </div>
          </section>

          <section className={styles.hyroxSection} aria-labelledby="hyrox-titulo">
            <p className={styles.hyroxKicker}>
              Centro Oficial HYROX · Calahorra
            </p>
            <h2 className={styles.hyroxTitle} id="hyrox-titulo">
              Rutina C · Mini-HYROX 30&apos; para cualquier nivel
            </h2>
            <p className={styles.hyroxLead}>
              Prueba el formato oficial en nuestra zona funcional con 90
              segundos de pausa entre bloques. Sin presión y con material
              oficial desde tu primera semana.
            </p>
            <div className={styles.hyroxGrid}>
              <div className={styles.hyroxCard}>
                <div className={styles.hyroxCardTag}>Bloque 1</div>
                <p className={styles.hyroxCardText}>
                  400 m cinta (o 500 m BikeErg) + 350 m SkiErg (Inicio: 250 m).
                </p>
              </div>
              <div className={styles.hyroxCard}>
                <div className={styles.hyroxCardTag}>Bloque 2</div>
                <p className={styles.hyroxCardText}>
                  400 m cinta + Empuje de trineo 2 × 15 m a carga controlada.
                </p>
              </div>
              <div className={styles.hyroxCard}>
                <div className={styles.hyroxCardTag}>Bloque 3</div>
                <p className={styles.hyroxCardText}>
                  400 m cinta + 400 m Remo Ergómetro a ritmo estable (Inicio:
                  300 m).
                </p>
              </div>
              <div className={styles.hyroxCard}>
                <div className={styles.hyroxCardTag}>Bloque 4</div>
                <p className={styles.hyroxCardText}>
                  400 m cinta + 40 m Farmer Carry + 20 Wall Balls (4–6 kg).
                </p>
              </div>
            </div>
          </section>

          <section className={styles.section} aria-labelledby="nutricion-titulo">
            <p className={styles.sectionKicker}>02 · Nutrición real</p>
            <h2 className={styles.sectionTitle} id="nutricion-titulo">
              5 desayunos y cenas rápidas altas en proteína (&lt;10 min)
            </h2>
            <p className={styles.sectionLead}>
              En tu guía completa también tienes el método del plato por
              objetivo (perder grasa, ganar músculo o energía diaria) y la lista
              de la compra inteligente de supermercado.
            </p>
            <div className={styles.mealList}>
              <div className={styles.mealRow}>
                <div>
                  <h3 className={styles.mealName}>
                    1. Bol proteico de yogur griego y frutos rojos (3 min)
                  </h3>
                  <p className={styles.mealDesc}>
                    250 g yogur griego 0 % + 30 g avena + frutos rojos + 15 g
                    nueces y canela.
                  </p>
                </div>
                <span className={styles.mealProt}>~32 g prot</span>
              </div>
              <div className={styles.mealRow}>
                <div>
                  <h3 className={styles.mealName}>
                    2. Tostadas integrales con huevos revueltos y pavo (6 min)
                  </h3>
                  <p className={styles.mealDesc}>
                    2 rebanadas de pan 100 % integral + 2 huevos + 60 g pechuga
                    de pavo + tomate con AOVE.
                  </p>
                </div>
                <span className={styles.mealProt}>~30 g prot</span>
              </div>
              <div className={styles.mealRow}>
                <div>
                  <h3 className={styles.mealName}>
                    3. Ensalada templada de pollo, garbanzos y aguacate (8 min)
                  </h3>
                  <p className={styles.mealDesc}>
                    Brotes verdes + 150 g pollo a la plancha + 100 g garbanzos
                    cocidos + 1/4 aguacate.
                  </p>
                </div>
                <span className={styles.mealProt}>~38 g prot</span>
              </div>
              <div className={styles.mealRow}>
                <div>
                  <h3 className={styles.mealName}>
                    4. Salteado exprés de gambas o merluza con arroz (8 min)
                  </h3>
                  <p className={styles.mealDesc}>
                    180 g gambas o merluza + salteado de verdura + medio vasito
                    de arroz integral.
                  </p>
                </div>
                <span className={styles.mealProt}>~35 g prot</span>
              </div>
              <div className={styles.mealRow}>
                <div>
                  <h3 className={styles.mealName}>
                    5. Tortilla jugosa con queso fresco y tomate (7 min)
                  </h3>
                  <p className={styles.mealDesc}>
                    2 huevos + 150 ml claras con espinacas + 50 g queso fresco
                    ligero + tomate aliñado.
                  </p>
                </div>
                <span className={styles.mealProt}>~34 g prot</span>
              </div>
            </div>
          </section>

          <div className={styles.ctaBanner}>
            <h2 className={styles.ctaBannerTitle}>
              Guarda la guía completa en tu móvil
            </h2>
            <p className={styles.ctaBannerText}>
              Incluye las tablas detalladas de las 3 rutinas, la lista de la
              compra por secciones, el calentamiento de 6 minutos y los horarios
              del club en Calahorra.
            </p>
            <div className={styles.actions} style={{ marginTop: "6px" }}>
              <a
                className={styles.primaryBtn}
                href={WELCOME_GIFT_FILE_PATH}
                download="Guia-Inicio-Social-Gym-14-Dias.pdf"
              >
                Descargar tu guía completa
              </a>
              <Link className={styles.secondaryBtn} href="/empezar">
                Ver cuotas y bonos
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

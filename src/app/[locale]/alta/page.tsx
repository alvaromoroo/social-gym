import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { AltaForm } from "@/components/sections/alta/AltaForm";
import styles from "@/components/sections/alta/Alta.module.css";
import { JsonLd } from "@/components/seo/JsonLd";
import { pageSeo } from "@/content/seo";
import {
  buildBreadcrumbs,
  buildPageGraph,
  buildWebPage,
} from "@/lib/seo/json-ld";
import { buildMetadata } from "@/lib/seo/metadata";

const seo = pageSeo["/alta"];

export const metadata: Metadata = buildMetadata(seo);

export default async function AltaPage({
  params,
}: PageProps<"/[locale]/alta">) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <>
      <JsonLd
        data={buildPageGraph([
          buildWebPage(seo.path, seo.title, seo.description),
          buildBreadcrumbs([{ name: "Alta nueva", path: seo.path }]),
        ])}
      />
      <section className={styles.page} aria-labelledby="alta-titulo">
        <div className={styles.shell}>
          <header className={styles.header}>
            <p className={styles.kicker}>Social Gym · Calahorra</p>
            <h1 className={styles.title} id="alta-titulo">
              Date de alta en 1 minuto
            </h1>
            <p className={styles.lead}>
              Crea tu ficha de socio online para activar tu acceso QR y elegir
              tu cuota o bono sin pasar por recepción.
            </p>
          </header>
          <AltaForm />
        </div>
      </section>
    </>
  );
}

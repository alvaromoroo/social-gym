import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { JsonLd } from "@/components/seo/JsonLd";
import { pageSeo } from "@/content/seo";
import {
  buildBreadcrumbs,
  buildPageGraph,
  buildWebPage,
} from "@/lib/seo/json-ld";
import { buildMetadata } from "@/lib/seo/metadata";

import { PrimeraVisitaClient } from "./PrimeraVisitaClient";

const seo = pageSeo["/primera-visita"];

export const metadata: Metadata = buildMetadata(seo);

export default async function PrimeraVisitaPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const ok = sp["ok"] === "1";
  const sessionId = typeof sp["session_id"] === "string" ? sp["session_id"] : "";

  return (
    <>
      <JsonLd
        data={buildPageGraph([
          buildWebPage(seo.path, seo.title, seo.description),
          buildBreadcrumbs([{ name: "Primera visita", path: seo.path }]),
        ])}
      />
      <PrimeraVisitaClient ok={ok} sessionId={sessionId} />
    </>
  );
}

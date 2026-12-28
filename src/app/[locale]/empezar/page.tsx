import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { HomePay } from "@/components/sections/home/HomePay";
import { MembresiasMotion } from "@/components/sections/membresias/MembresiasMotion";
import { MembershipStore } from "@/components/sections/membresias/MembershipStore";
import { PlansFaq } from "@/components/sections/membresias/PlansFaq";
import { PlansGrid } from "@/components/sections/membresias/PlansGrid";
import { PortalCta } from "@/components/sections/membresias/PortalCta";
import { JsonLd } from "@/components/seo/JsonLd";
import { faq } from "@/content/faq";
import { pageSeo } from "@/content/seo";
import { site } from "@/content/site";
import { checkoutMode } from "@/lib/checkout-mode";
import { DIGITAL_PROGRAMS_ENABLED } from "@/lib/features";
import {
  buildBreadcrumbs,
  buildFaqPage,
  buildPageGraph,
  buildWebPage,
} from "@/lib/seo/json-ld";
import { buildMetadata } from "@/lib/seo/metadata";

const seo = DIGITAL_PROGRAMS_ENABLED
  ? {
      ...pageSeo["/empezar"],
      title: "Pagar online · bonos y HYROX | Social Gym Calahorra",
      description:
        "Paga online en Social Gym Calahorra: bono 1 día 9 €, bono 7 días 25 €, 5 accesos y programas HYROX. Stripe, alta al instante y acceso con QR.",
    }
  : pageSeo["/empezar"];

export const metadata: Metadata = buildMetadata(seo);

/**
 * The club's single online payment page: day passes, memberships and the
 * Stripe customer portal. Digital programs stay in the catalog and can be
 * shown again with NEXT_PUBLIC_DIGITAL_PROGRAMS_ENABLED=1.
 * /membresias redirects here.
 */
export default async function PagarPage({
  params,
}: PageProps<"/[locale]/empezar">) {
  const { locale } = await params;
  setRequestLocale(locale);

  return (
    <>
      <JsonLd
        data={buildPageGraph([
          buildWebPage(seo.path, seo.title, seo.description),
          buildBreadcrumbs([{ name: "Empezar", path: seo.path }]),
          buildFaqPage(faq),
        ])}
      />
      <HomePay />
      <MembresiasMotion shopUrl={site.virtuagym.shopEmbedUrl}>
        <PlansGrid />
        {checkoutMode() === "virtuagym" ? <MembershipStore /> : <PortalCta />}
        <PlansFaq />
      </MembresiasMotion>
    </>
  );
}

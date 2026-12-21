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
import {
  buildBreadcrumbs,
  buildFaqPage,
  buildPageGraph,
  buildWebPage,
} from "@/lib/seo/json-ld";
import { buildMetadata } from "@/lib/seo/metadata";

const seo = pageSeo["/empezar"];

export const metadata: Metadata = buildMetadata(seo);

/**
 * The club's single online payment page: day passes, monthly card
 * subscriptions, the HYROX digital store and the Stripe customer portal.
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

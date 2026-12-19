import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { HomePay } from "@/components/sections/home/HomePay";
import { pageSeo } from "@/content/seo";
import { buildMetadata } from "@/lib/seo/metadata";

const seo = pageSeo["/pagar"];

export const metadata: Metadata = buildMetadata(seo);

export default async function PagarPage({
  params,
}: PageProps<"/[locale]/pagar">) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <HomePay />;
}

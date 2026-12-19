import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import styles from "@/components/conversion/Conversion.module.css";
import { LandingFooter } from "@/components/conversion/LandingFooter";
import { LandingHeader } from "@/components/conversion/LandingHeader";
import { ThanksClient } from "@/components/conversion/ThanksClient";
import { pageSeo } from "@/content/seo";
import { buildMetadata } from "@/lib/seo/metadata";

const seo = pageSeo["/gracias"];

export const metadata: Metadata = {
  ...buildMetadata(seo),
  robots: { index: false, follow: false },
};

export default async function GraciasPage({
  params,
  searchParams,
}: PageProps<"/[locale]/gracias"> & {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { locale } = await params;
  const query = await searchParams;
  setRequestLocale(locale);

  return (
    <div className={styles.page}>
      <LandingHeader />
      <ThanksClient sessionId={query.session_id ?? ""} />
      <LandingFooter />
    </div>
  );
}

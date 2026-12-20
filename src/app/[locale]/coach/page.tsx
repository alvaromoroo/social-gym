import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { CoachChat } from "@/components/coach/CoachChat";
import { pageSeo } from "@/content/seo";
import { buildMetadata } from "@/lib/seo/metadata";

const seo = pageSeo["/coach"];

export const metadata: Metadata = {
  ...buildMetadata(seo),
  robots: { index: false, follow: false },
};

export default async function CoachPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  return <CoachChat />;
}

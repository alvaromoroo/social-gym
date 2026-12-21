import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";

import { getProduct } from "@/lib/catalog";
import { MIGRATION_PLAN_IDS } from "@/lib/migration";

import { CardMigration, type PlanOption } from "./CardMigration";

export const metadata: Metadata = {
  title: "Actualiza tu cuota a tarjeta automática · Social Gym Calahorra",
  description: "Mantén tu cuota en 50 €/mes activando el pago con tarjeta. 0 € hoy, primer cobro el día 1.",
  robots: { index: false, follow: false },
};

export default async function TarjetaPage({ params, searchParams }: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const plans: PlanOption[] = MIGRATION_PLAN_IDS.map((id) => {
    const p = getProduct(id);
    if (!p) throw new Error("missing plan " + id);
    const months = p.interval === "year" ? 12 : (p.intervalCount ?? 1);
    return { id, name: p.name, amountCents: p.amountCents, months };
  });
  const initial = typeof sp["plan"] === "string" ? sp["plan"] : "mensual";
  return <CardMigration plans={plans} ok={sp["ok"] === "1"} initialPlan={initial} locale={locale} />;
}

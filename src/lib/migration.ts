import type { CatalogProductId } from "@/lib/catalog";

/** Cuotas recurrentes ofrecidas a socios que migran de SEPA a tarjeta. */
export const MIGRATION_PLAN_IDS = [
  "mensual",
  "trimestral",
  "semestral",
  "anual",
] as const satisfies readonly CatalogProductId[];

export type MigrationPlanId = (typeof MIGRATION_PLAN_IDS)[number];

export function isMigrationPlanId(id: string): id is MigrationPlanId {
  return (MIGRATION_PLAN_IDS as readonly string[]).includes(id);
}

/** Offset (ms) of Europe/Madrid vs UTC at a given instant. */
function madridOffsetMs(at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Madrid",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

/** Unix seconds of day 1 of next month at 08:00 Europe/Madrid. */
export function firstOfNextMonthMadrid(now: Date = new Date()): number {
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Madrid", year: "numeric", month: "numeric" }).formatToParts(now);
  const y = Number(fmt.find((p) => p.type === "year")?.value);
  const m = Number(fmt.find((p) => p.type === "month")?.value); // 1-12
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 0 : m; // 0-based next month
  const guess = Date.UTC(ny, nm, 1, 8, 0, 0);
  const offset = madridOffsetMs(new Date(guess));
  return Math.floor((guess - offset) / 1000);
}

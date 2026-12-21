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

const YMD_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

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
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour"),
    get("minute"),
    get("second"),
  );
  return asUtc - Math.floor(at.getTime() / 1000) * 1000;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** Today's YYYY-MM-DD in Europe/Madrid. */
export function madridTodayYmd(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(
    now,
  );
}

/** Adds days to a YYYY-MM-DD calendar string safely in UTC. */
export function addDaysYmd(ymd: string, days: number): string {
  const m = YMD_RE.exec(ymd);
  if (!m) return ymd;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days));
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

/** First day of next month in Europe/Madrid as YYYY-MM-DD. */
export function firstOfNextMonthYmd(now: Date = new Date()): string {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "numeric",
  }).formatToParts(now);
  const y = Number(fmt.find((p) => p.type === "year")?.value);
  const m = Number(fmt.find((p) => p.type === "month")?.value); // 1-12
  const ny = m === 12 ? y + 1 : y;
  const nm = m === 12 ? 1 : m + 1;
  return `${ny}-${pad2(nm)}-01`;
}

/** First day of the month immediately following a YYYY-MM-DD date. */
export function firstOfMonthAfterYmd(ymd: string): string {
  const m = YMD_RE.exec(ymd);
  if (!m) return firstOfNextMonthYmd();
  const y = Number(m[1]);
  const mo = Number(m[2]); // 1-12
  const ny = mo === 12 ? y + 1 : y;
  const nm = mo === 12 ? 1 : mo + 1;
  return `${ny}-${pad2(nm)}-01`;
}

/** Unix seconds for YYYY-MM-DD at 08:00:00 Europe/Madrid. */
export function madridMorningUnix(ymd: string): number {
  const m = YMD_RE.exec(ymd);
  if (!m) return firstOfNextMonthMadrid();
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const guess = Date.UTC(y, mo - 1, d, 8, 0, 0);
  const offset = madridOffsetMs(new Date(guess));
  return Math.floor((guess - offset) / 1000);
}

/** Unix seconds of day 1 of next month at 08:00 Europe/Madrid. */
export function firstOfNextMonthMadrid(now: Date = new Date()): number {
  return madridMorningUnix(firstOfNextMonthYmd(now));
}

/** Validates YYYY-MM-DD is a real calendar date at least tomorrow and <= 365 days ahead in Europe/Madrid. */
export function isValidRenewalYmd(
  ymd: string,
  now: Date = new Date(),
): boolean {
  const m = YMD_RE.exec(ymd);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const check = new Date(Date.UTC(y, mo - 1, d));
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() + 1 !== mo ||
    check.getUTCDate() !== d
  ) {
    return false;
  }
  const today = madridTodayYmd(now);
  const minYmd = addDaysYmd(today, 1);
  const maxYmd = addDaysYmd(today, 365);
  return ymd >= minYmd && ymd <= maxYmd;
}

export interface MonthlyProrationBreakdown {
  isFirstOfMonth: boolean;
  dayOfMonth: number;
  daysInMonth: number;
  daysRemaining: number;
  proratedCents: number;
  nextFirstYmd: string;
  monthName: string;
}

const ES_MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

export function formatSpanishDayMonth(ymd: string): string {
  const m = YMD_RE.exec(ymd);
  if (!m) return ymd;
  const mo = Number(m[2]);
  const d = Number(m[3]);
  const name = ES_MONTHS[mo - 1] ?? "";
  return `${d} de ${name}`;
}

/**
 * Calculates exact monthly proration from renewalYmd (inclusive) to the 1st of the following month.
 * Matches Stripe's billing_cycle_anchor_config { day_of_month: 1 } + trial_end proration formula.
 */
export function calculateMonthlyProration(
  renewalYmd: string,
  monthlyAmountCents: number,
): MonthlyProrationBreakdown {
  const m = YMD_RE.exec(renewalYmd);
  const safeYmd = m ? renewalYmd : firstOfNextMonthYmd();
  const parts = YMD_RE.exec(safeYmd)!;
  const y = Number(parts[1]);
  const mo = Number(parts[2]); // 1-12
  const d = Number(parts[3]);
  const daysInMonth = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const isFirstOfMonth = d === 1;
  const daysRemaining = isFirstOfMonth ? daysInMonth : daysInMonth - d + 1;
  const proratedCents = isFirstOfMonth
    ? monthlyAmountCents
    : Math.round((monthlyAmountCents * daysRemaining) / daysInMonth);
  return {
    isFirstOfMonth,
    dayOfMonth: d,
    daysInMonth,
    daysRemaining,
    proratedCents,
    nextFirstYmd: firstOfMonthAfterYmd(safeYmd),
    monthName: ES_MONTHS[mo - 1] ?? "",
  };
}

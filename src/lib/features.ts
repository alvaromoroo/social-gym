/**
 * Central feature flags for phased rollouts.
 *
 * Phase 1 keeps Coach Online hidden by default (NEXT_PUBLIC_COACH_ENABLED !== "1")
 * while memberships, day passes, training plans and member registration go live.
 *
 * /empezar currently shows only in-club day passes and memberships. Digital
 * programs (HYROX store, downloadable plans, Coach Online) stay in the catalog
 * and checkout APIs; set NEXT_PUBLIC_DIGITAL_PROGRAMS_ENABLED=1 to show them
 * again on the payment page.
 */
export const COACH_ONLINE_ENABLED =
  process.env.NEXT_PUBLIC_COACH_ENABLED === "1";

export const DIGITAL_PROGRAMS_ENABLED =
  process.env.NEXT_PUBLIC_DIGITAL_PROGRAMS_ENABLED === "1";

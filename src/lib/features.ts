/**
 * Central feature flags for phased rollouts.
 *
 * Phase 1 keeps Coach Online hidden by default (NEXT_PUBLIC_COACH_ENABLED !== "1")
 * while memberships, day passes, training plans and member registration go live.
 */
export const COACH_ONLINE_ENABLED =
  process.env.NEXT_PUBLIC_COACH_ENABLED === "1";

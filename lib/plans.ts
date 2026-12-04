/** Plan pricing + expiry helpers. Amounts in cents (USD).
 *
 * Pricing model (US-market fix, 2026-12-04):
 * - FREE: up to 3 members + unlimited expenses (core splitting is free forever).
 * - PREMIUM: flat per HOUSEHOLD (apartment), one payer — $4.98/month or $39.99/year.
 * - TRIAL: every NEW apartment gets a one-time 7-day free Premium trial
 *   (trialEndsAt); apartments created before this feature have no trial.
 *   Premium unlocks extras only: CSV import, security-deposit tracking.
 * Legacy plan values BASIC / PRO (per-member pricing, retired) are treated as
 * PREMIUM until their planExpiresAt passes, then FREE.
 */

export type BillingPeriod = "MONTHLY" | "YEARLY";

export const PREMIUM_PRICING_CENTS: Record<BillingPeriod, number> = {
  MONTHLY: 498, // $4.98 per household per month
  YEARLY: 3999, // $39.99 per household per year
};

export const PLAN_PERIOD_DAYS: Record<BillingPeriod, number> = {
  MONTHLY: 30,
  YEARLY: 365,
};

/** Member cap per plan (owner order 2026-12-04): FREE max 3 members total
 * (including admin), PREMIUM unlimited. Limit applies to NEW adds only —
 * existing members are never removed. */
export const PLAN_MAX_MEMBERS: Record<"FREE" | "PREMIUM", number> = {
  FREE: 3,
  PREMIUM: Infinity,
};

export function maxMembers(apartment: { plan: string; planExpiresAt?: Date | null; trialEndsAt?: Date | null }): number {
  return effectivePlan(apartment) === "PREMIUM" ? PLAN_MAX_MEMBERS.PREMIUM : PLAN_MAX_MEMBERS.FREE;
}

export const MEMBER_LIMIT_ERROR =
  "Free plan allows up to 3 members. Upgrade to Premium for unlimited members.";

/** One-time free Premium trial length for NEW apartments (owner order 2026-12-04). */
export const TRIAL_DAYS = 7;

/**
 * The plan that actually applies right now. A paid plan whose
 * planExpiresAt has passed behaves as FREE until renewed. An active
 * 7-day trial (trialEndsAt in the future) also counts as PREMIUM.
 * Returns "FREE" | "PREMIUM".
 */
export function effectivePlan(apartment: {
  plan: string;
  planExpiresAt?: Date | null;
  trialEndsAt?: Date | null;
}): string {
  const plan = (apartment.plan || "FREE").toUpperCase();
  const now = Date.now();
  // PREMIUM, plus legacy BASIC/PRO rows that are still within their paid period.
  const paidActive =
    plan !== "FREE" && (!apartment.planExpiresAt || apartment.planExpiresAt.getTime() > now);
  if (paidActive) return "PREMIUM";
  if (apartment.trialEndsAt && apartment.trialEndsAt.getTime() > now) return "PREMIUM";
  return "FREE";
}

/** True when Premium comes from the free trial, not a paid period. */
export function isOnTrial(apartment: {
  plan: string;
  planExpiresAt?: Date | null;
  trialEndsAt?: Date | null;
}): boolean {
  if (!apartment.trialEndsAt || apartment.trialEndsAt.getTime() <= Date.now()) return false;
  // Paid period extending beyond the trial means they already bought Premium.
  if (apartment.planExpiresAt && apartment.planExpiresAt.getTime() > apartment.trialEndsAt.getTime()) {
    return false;
  }
  return true;
}

/** Whole days left in the trial (ceil), 0 when no active trial. */
export function trialDaysLeft(apartment: { trialEndsAt?: Date | null }): number {
  if (!apartment.trialEndsAt) return 0;
  const ms = apartment.trialEndsAt.getTime() - Date.now();
  return ms > 0 ? Math.ceil(ms / (24 * 60 * 60 * 1000)) : 0;
}

export function isPremium(apartment: { plan: string; planExpiresAt?: Date | null; trialEndsAt?: Date | null }): boolean {
  return effectivePlan(apartment) === "PREMIUM";
}

/** Flat household price for Premium for one billing period. Null for FREE/unknown. */
export function planPriceCents(plan: string, period: BillingPeriod = "MONTHLY"): number | null {
  const p = (plan || "").toUpperCase();
  if (p !== "PREMIUM" && p !== "BASIC" && p !== "PRO") return null;
  return PREMIUM_PRICING_CENTS[period] ?? PREMIUM_PRICING_CENTS.MONTHLY;
}

export function periodDays(period: BillingPeriod = "MONTHLY"): number {
  return PLAN_PERIOD_DAYS[period] ?? PLAN_PERIOD_DAYS.MONTHLY;
}

export function normalizePeriod(value: unknown): BillingPeriod {
  return String(value || "").toUpperCase() === "YEARLY" ? "YEARLY" : "MONTHLY";
}

/** Plan pricing + expiry helpers. Amounts in cents (USD).
 *
 * Pricing model (US-market fix, 2026-12-04):
 * - FREE: unlimited members + unlimited expenses (core splitting is free forever).
 * - PREMIUM: flat per HOUSEHOLD (apartment), one payer — $4.98/month or $39.99/year.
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

/**
 * The plan that actually applies right now. A paid plan whose
 * planExpiresAt has passed behaves as FREE until renewed.
 * Returns "FREE" | "PREMIUM".
 */
export function effectivePlan(apartment: { plan: string; planExpiresAt?: Date | null }): string {
  const plan = (apartment.plan || "FREE").toUpperCase();
  if (plan === "FREE") return "FREE";
  if (apartment.planExpiresAt && apartment.planExpiresAt.getTime() < Date.now()) {
    return "FREE";
  }
  // PREMIUM, plus legacy BASIC/PRO rows that are still within their paid period.
  return "PREMIUM";
}

export function isPremium(apartment: { plan: string; planExpiresAt?: Date | null }): boolean {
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

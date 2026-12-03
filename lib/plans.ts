/** Plan pricing + expiry helpers. Amounts in cents (USD). */

export const PLAN_PRICING_CENTS: Record<string, number> = {
  BASIC: 250, // $2.50 per roommate per month
  PRO: 400, // $4.00 per roommate per month
};

export const PLAN_PERIOD_DAYS = 30;

/**
 * The plan that actually applies right now. A paid plan whose
 * planExpiresAt has passed behaves as FREE until renewed.
 */
export function effectivePlan(apartment: { plan: string; planExpiresAt?: Date | null }): string {
  const plan = (apartment.plan || "FREE").toUpperCase();
  if (plan === "FREE") return "FREE";
  if (apartment.planExpiresAt && apartment.planExpiresAt.getTime() < Date.now()) {
    return "FREE";
  }
  return plan;
}

/** One-month price for a plan, based on current member count. Null for FREE/unknown. */
export function planPriceCents(plan: string, memberCount: number): number | null {
  const perRoommate = PLAN_PRICING_CENTS[(plan || "").toUpperCase()];
  if (!perRoommate) return null;
  return perRoommate * Math.max(1, memberCount);
}

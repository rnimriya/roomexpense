/**
 * Rent-split math (pure functions, amounts in cents).
 * Every splitter uses the largest-remainder method so shares always sum
 * exactly to the total — no lost or invented cents.
 */

export type RentShare = { userId: string; amountCents: number };

function largestRemainder(totalCents: number, weights: number[]): number[] {
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  if (totalWeight <= 0) {
    // Degenerate weights: fall back to an equal split.
    return largestRemainder(totalCents, weights.map(() => 1));
  }
  const exact = weights.map((w) => (totalCents * w) / totalWeight);
  const floors = exact.map((v) => Math.floor(v));
  let remainder = totalCents - floors.reduce((a, b) => a + b, 0);
  const order = exact
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);
  const result = [...floors];
  for (const { i } of order) {
    if (remainder <= 0) break;
    result[i] += 1;
    remainder -= 1;
  }
  return result;
}

/** Equal split among members. */
export function splitRentEqual(totalCents: number, userIds: string[]): RentShare[] {
  if (userIds.length === 0) return [];
  const shares = largestRemainder(totalCents, userIds.map(() => 1));
  return userIds.map((userId, i) => ({ userId, amountCents: shares[i] }));
}

/** Split by room size (square feet). Bigger room pays more. */
export function splitRentBySqft(
  totalCents: number,
  rooms: { userId: string; sqft: number }[]
): RentShare[] {
  const shares = largestRemainder(
    totalCents,
    rooms.map((r) => Math.max(0, r.sqft || 0))
  );
  return rooms.map((r, i) => ({ userId: r.userId, amountCents: shares[i] }));
}

/** Split by income share. Higher income pays more. */
export function splitRentByIncome(
  totalCents: number,
  incomes: { userId: string; income: number }[]
): RentShare[] {
  const shares = largestRemainder(
    totalCents,
    incomes.map((r) => Math.max(0, r.income || 0))
  );
  return incomes.map((r, i) => ({ userId: r.userId, amountCents: shares[i] }));
}

/**
 * Prorated share for a partial month: someone who lived `daysPresent`
 * out of `daysInMonth` pays that fraction of their full-month share.
 */
export function prorateShare(fullShareCents: number, daysPresent: number, daysInMonth: number): number {
  if (daysInMonth <= 0) return fullShareCents;
  const clamped = Math.max(0, Math.min(daysPresent, daysInMonth));
  return Math.round((fullShareCents * clamped) / daysInMonth);
}

/**
 * Prorated split for a month where members were present for different
 * numbers of days (move-in / move-out mid-month). Weights = days present,
 * so the total still sums exactly and a member present 0 days pays 0.
 */
export function splitRentProrated(
  totalCents: number,
  presence: { userId: string; daysPresent: number }[]
): RentShare[] {
  const shares = largestRemainder(
    totalCents,
    presence.map((p) => Math.max(0, p.daysPresent || 0))
  );
  return presence.map((p, i) => ({ userId: p.userId, amountCents: shares[i] }));
}

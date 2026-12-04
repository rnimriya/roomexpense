export type ParticipantRow = { userId: string; amountPaid: number; amountOwed: number };
export type SettlementRow = { payerId: string; payeeId: string; amount: number };

/**
 * Net balance per user in cents.
 * Positive = the group owes this user. Negative = this user owes the group.
 * balance = (paid - owed) + settlementsPaid - settlementsReceived
 */
export function computeNetBalances(
  userIds: string[],
  participants: ParticipantRow[],
  settlements: SettlementRow[]
): Map<string, number> {
  const balances = new Map<string, number>();
  for (const id of userIds) balances.set(id, 0);
  for (const p of participants) {
    balances.set(p.userId, (balances.get(p.userId) ?? 0) + p.amountPaid - p.amountOwed);
  }
  for (const s of settlements) {
    balances.set(s.payerId, (balances.get(s.payerId) ?? 0) + s.amount);
    balances.set(s.payeeId, (balances.get(s.payeeId) ?? 0) - s.amount);
  }
  return balances;
}

export type SimplifiedDebt = { debtor: string; creditor: string; amount: number };

/** Greedy debt simplification: fewest transfers to zero everyone out. */
export function simplifyDebts(netBalances: Map<string, number>): SimplifiedDebt[] {
  const debtors = Array.from(netBalances.entries())
    .filter(([, bal]) => bal < 0)
    .sort((a, b) => a[1] - b[1]);
  const creditors = Array.from(netBalances.entries())
    .filter(([, bal]) => bal > 0)
    .sort((a, b) => b[1] - a[1]);

  const working = new Map(netBalances);
  const debts: SimplifiedDebt[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const debtorId = debtors[i][0];
    const creditorId = creditors[j][0];
    const debtorBal = working.get(debtorId) ?? 0;
    const creditorBal = working.get(creditorId) ?? 0;
    const amount = Math.min(-debtorBal, creditorBal);
    if (amount > 0) {
      debts.push({ debtor: debtorId, creditor: creditorId, amount });
      working.set(debtorId, debtorBal + amount);
      working.set(creditorId, creditorBal - amount);
    }
    if ((working.get(debtorId) ?? 0) === 0) i++;
    if ((working.get(creditorId) ?? 0) === 0) j++;
  }
  return debts;
}

/** Split `total` cents by percentage weights, distributing rounding remainder so the sum is exact. */
export function splitByPercent(total: number, percents: number[]): number[] {
  // Harden (audit F-4): if percents don't sum to 100, normalize them
  // proportionally so shares can never exceed (or fall short of) the
  // total. Callers already validate sum≈100; this keeps the pure
  // function safe if ever called unguarded.
  const pctSum = percents.reduce((a, b) => a + b, 0);
  const normalized =
    pctSum > 0 && Math.abs(pctSum - 100) > 0.001
      ? percents.map((p) => (p / pctSum) * 100)
      : percents;
  const raw = normalized.map((p) => (total * p) / 100);
  const floored = raw.map((v) => Math.floor(v));
  let remainder = total - floored.reduce((a, b) => a + b, 0);
  const order = raw
    .map((v, idx) => ({ idx, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac);
  let k = 0;
  while (remainder > 0 && order.length > 0) {
    floored[order[k % order.length].idx] += 1;
    remainder -= 1;
    k += 1;
  }
  return floored;
}

/** Equal split with exact remainder distribution. */
export function splitEqual(total: number, count: number): number[] {
  if (count <= 0) return [];
  const base = Math.floor(total / count);
  const remainder = total - base * count;
  return Array.from({ length: count }, (_, i) => base + (i < remainder ? 1 : 0));
}


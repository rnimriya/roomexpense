import { prisma } from "@/lib/prisma";
import { computeNetBalances, simplifyDebts } from "@/lib/balances-math";

export * from "@/lib/balances-math";

/**
 * Load balances for one apartment from the DB.
 * Excludes soft-deleted expenses and recurring templates; includes settlements.
 */
export async function getApartmentBalances(apartmentId: string) {
  const [members, participants, settlements] = await Promise.all([
    prisma.apartmentMember.findMany({
      where: { apartmentId },
      select: { userId: true },
    }),
    prisma.expenseParticipant.findMany({
      where: {
        expense: { apartmentId, isDeleted: false, isRecurring: false },
      },
      select: { userId: true, amountPaid: true, amountOwed: true },
    }),
    prisma.settlement.findMany({
      where: { apartmentId },
      select: { payerId: true, payeeId: true, amount: true },
    }),
  ]);
  const userIds = members.map((m) => m.userId);
  const netBalances = computeNetBalances(userIds, participants, settlements);
  return { netBalances, debts: simplifyDebts(netBalances) };
}

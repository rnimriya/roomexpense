import { prisma } from "@/lib/prisma";
import { PLAN_PERIOD_DAYS } from "@/lib/plans";

/**
 * Record a verified payment and activate the paid plan for one period.
 * Idempotent on providerOrderId: a repeated capture/webhook for the same
 * order does not double-extend the plan.
 */
export async function applyPaidPlan(input: {
  apartmentId: string;
  userId: string;
  plan: string;
  providerOrderId: string;
  amountCents: number;
  currency: string;
}): Promise<{ alreadyApplied: boolean }> {
  const existing = await prisma.payment.findUnique({
    where: { providerOrderId: input.providerOrderId },
  });
  if (existing && existing.status === "COMPLETED") {
    return { alreadyApplied: true };
  }

  const expiresAt = new Date(Date.now() + PLAN_PERIOD_DAYS * 24 * 60 * 60 * 1000);
  await prisma.$transaction([
    prisma.payment.upsert({
      where: { providerOrderId: input.providerOrderId },
      create: {
        apartmentId: input.apartmentId,
        userId: input.userId,
        provider: "PAYPAL",
        providerOrderId: input.providerOrderId,
        amountCents: input.amountCents,
        currency: input.currency,
        status: "COMPLETED",
      },
      update: { status: "COMPLETED" },
    }),
    prisma.apartment.update({
      where: { id: input.apartmentId },
      data: {
        plan: input.plan.toUpperCase(),
        planExpiresAt: expiresAt,
        billingProvider: "PAYPAL",
        subscriptionStatus: "ACTIVE",
        currentPeriodEnd: expiresAt,
      },
    }),
  ]);
  return { alreadyApplied: false };
}

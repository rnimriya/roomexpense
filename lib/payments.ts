import { prisma } from "@/lib/prisma";
import { periodDays, type BillingPeriod } from "@/lib/plans";

/**
 * Record a verified payment and activate Premium for one billing period.
 * Idempotent on providerOrderId: a repeated capture/webhook for the same
 * order does not double-extend the plan.
 */
export async function applyPaidPlan(input: {
  apartmentId: string;
  userId: string;
  plan: string;
  provider?: string;
  period?: BillingPeriod;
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

  const provider = (input.provider || "PAYPAL").toUpperCase();
  const days = periodDays(input.period ?? "MONTHLY");
  // If a free trial is still running, the paid period starts when the trial
  // ends (base = max(now, trialEndsAt)) so trial days are never lost.
  const apt = await prisma.apartment.findUnique({
    where: { id: input.apartmentId },
    select: { trialEndsAt: true },
  });
  const base = Math.max(Date.now(), apt?.trialEndsAt?.getTime() ?? 0);
  const expiresAt = new Date(base + days * 24 * 60 * 60 * 1000);
  await prisma.$transaction([
    prisma.payment.upsert({
      where: { providerOrderId: input.providerOrderId },
      create: {
        apartmentId: input.apartmentId,
        userId: input.userId,
        provider,
        providerOrderId: input.providerOrderId,
        amountCents: input.amountCents,
        currency: input.currency,
        status: "COMPLETED",
      },
      update: { status: "COMPLETED", provider },
    }),
    prisma.apartment.update({
      where: { id: input.apartmentId },
      data: {
        plan: "PREMIUM",
        planExpiresAt: expiresAt,
        billingProvider: provider,
        subscriptionStatus: "ACTIVE",
        currentPeriodEnd: expiresAt,
      },
    }),
  ]);
  return { alreadyApplied: false };
}

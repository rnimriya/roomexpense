import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { RoommatesClient } from "./RoommatesClient";
import { ensureApartmentAdmin, getUserMembership } from "@/lib/authz";
import { effectivePlan, isOnTrial, trialDaysLeft } from "@/lib/plans";
import { getApartmentBalances } from "@/lib/balances";
import { after } from "next/server";

export default async function RoommatesPage() {
  const session = await getServerSession(authOptions);
  if (!session || !session.user) redirect("/login");

  const currentUserId = (session.user as { id?: string }).id;
  if (!currentUserId) redirect("/login");

  const membership = await getUserMembership(currentUserId);
  if (!membership) redirect("/apartment/new");

  after(async () => {
    await ensureApartmentAdmin(membership.apartmentId).catch(() => undefined);
  });

  const apartment = await prisma.apartment.findUnique({
    where: { id: membership.apartmentId },
    include: {
      members: {
        include: {
          user: { select: { id: true, name: true, email: true, image: true, phone: true, isPhantom: true } },
        },
        orderBy: { joinedAt: "asc" },
      },
    },
  });

  if (!apartment) {
    redirect("/dashboard");
  }

  // Map to serializable props
  const serializedApartment = {
    id: apartment.id,
    name: apartment.name,
    plan: effectivePlan(apartment),
    planExpiresAt: apartment.planExpiresAt ? apartment.planExpiresAt.toISOString() : null,
    onTrial: isOnTrial(apartment),
    trialDaysLeft: trialDaysLeft(apartment),
    currency: apartment.currency,
    inviteLinkToken: apartment.inviteLinkToken,
  };

  const serializedMembers = apartment.members.map((m) => ({
    userId: m.userId,
    apartmentId: m.apartmentId,
    isAdmin: m.isAdmin,
    user: {
      id: m.user.id,
      name: m.user.name,
      email: m.user.email,
      image: m.user.image,
      phone: m.user.phone,
      isPhantom: m.user.isPhantom,
    },
  }));

  const myMemberships = await prisma.apartmentMember.findMany({
    where: { userId: currentUserId },
    orderBy: { joinedAt: "asc" },
    select: { apartment: { select: { id: true, name: true } } },
  });
  const myApartments = myMemberships.map((m) => ({ id: m.apartment.id, name: m.apartment.name }));

  // Peer balances vs the current user (positive = they owe you) + shared
  // recurring bills, for the v0-pattern members list.
  const [{ debts }, recurringBills] = await Promise.all([
    getApartmentBalances(apartment.id),
    prisma.expense.findMany({
      where: { apartmentId: apartment.id, isRecurring: true, isDeleted: false },
      select: { id: true, description: true, totalAmount: true, category: true },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
  ]);
  const peerBalances: Record<string, number> = {};
  for (const m of apartment.members) {
    if (m.userId === currentUserId) continue;
    let share = 0;
    for (const d of debts) {
      if (d.debtor === m.userId && d.creditor === currentUserId) share += d.amount;
      if (d.debtor === currentUserId && d.creditor === m.userId) share -= d.amount;
    }
    peerBalances[m.userId] = share;
  }

  return (
    <RoommatesClient
      apartment={serializedApartment}
      members={serializedMembers}
      currentUserId={currentUserId}
      myApartments={myApartments}
      peerBalances={peerBalances}
      sharedBills={recurringBills}
    />
  );
}

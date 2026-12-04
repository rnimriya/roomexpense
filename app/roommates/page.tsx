import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";
import { RoommatesClient } from "./RoommatesClient";
import { ensureApartmentAdmin, getUserMembership } from "@/lib/authz";
import { effectivePlan } from "@/lib/plans";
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

  return (
    <RoommatesClient
      apartment={serializedApartment}
      members={serializedMembers}
      currentUserId={currentUserId}
      myApartments={myApartments}
    />
  );
}

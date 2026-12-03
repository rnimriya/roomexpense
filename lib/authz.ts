import { getServerSession } from "next-auth";
import { cookies } from "next/headers";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { cache } from "react";

export const ACTIVE_APARTMENT_COOKIE = "rentify_apt";

/** Returns the signed-in user's id or throws. Never falls back to a seeded user. */
export async function requireUserId(): Promise<string> {
  const session = await getServerSession(authOptions);
  const id = (session?.user as { id?: string } | undefined)?.id;
  if (!id) throw new Error("Unauthorized. Please sign in again.");
  return id;
}

/** The user's active apartment membership (cookie-selected, else first), or null. Deduped per request. */
export const getUserMembership = cache(async (userId: string) => {
  const cookieStore = await cookies();
  const activeId = cookieStore.get(ACTIVE_APARTMENT_COOKIE)?.value;
  if (activeId) {
    const active = await prisma.apartmentMember.findUnique({
      where: { apartmentId_userId: { apartmentId: activeId, userId } },
      include: { apartment: true },
    });
    if (active) return active;
  }
  return prisma.apartmentMember.findFirst({
    where: { userId },
    orderBy: { joinedAt: "asc" },
    include: { apartment: true },
  });
});

/** Throws unless the user is a member of the apartment. Returns the membership. */
export async function requireMembership(userId: string, apartmentId: string) {
  const membership = await prisma.apartmentMember.findUnique({
    where: { apartmentId_userId: { apartmentId, userId } },
  });
  if (!membership) throw new Error("You are not a member of this apartment.");
  return membership;
}

/** Resolves the apartment a user is acting in (their first membership) or throws. */
export async function requireUserApartment(userId: string) {
  const membership = await getUserMembership(userId);
  if (!membership) throw new Error("No apartment found. Create or join an apartment first.");
  return membership;
}

/**
 * Self-healing admin: apartments created before the creator-admin fix may have
 * zero admins. Promote the earliest member so admin features work.
 */
export async function ensureApartmentAdmin(apartmentId: string) {
  const adminCount = await prisma.apartmentMember.count({
    where: { apartmentId, isAdmin: true },
  });
  if (adminCount > 0) return;
  const earliest = await prisma.apartmentMember.findFirst({
    where: { apartmentId },
    orderBy: { joinedAt: "asc" },
  });
  if (earliest) {
    await prisma.apartmentMember.update({
      where: { apartmentId_userId: { apartmentId, userId: earliest.userId } },
      data: { isAdmin: true },
    });
  }
}

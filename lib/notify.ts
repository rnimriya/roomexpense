import { prisma } from "@/lib/prisma";

/** Create in-app notifications for apartment members (excluding the actor). */
export async function notifyApartmentMembers(params: {
  apartmentId: string;
  actorId: string;
  type: string;
  title: string;
  body: string;
  link?: string;
}) {
  const members = await prisma.apartmentMember.findMany({
    where: { apartmentId: params.apartmentId, userId: { not: params.actorId } },
    select: { userId: true },
  });
  if (members.length === 0) return;
  await prisma.notification.createMany({
    data: members.map((m) => ({
      userId: m.userId,
      apartmentId: params.apartmentId,
      type: params.type,
      title: params.title,
      body: params.body,
      link: params.link ?? null,
    })),
  });
}

export async function notifyUser(params: {
  userId: string;
  apartmentId?: string;
  type: string;
  title: string;
  body: string;
  link?: string;
}) {
  await prisma.notification.create({
    data: {
      userId: params.userId,
      apartmentId: params.apartmentId ?? null,
      type: params.type,
      title: params.title,
      body: params.body,
      link: params.link ?? null,
    },
  });
}

import { prisma } from "@/lib/prisma";
import { sendPushToUser } from "@/lib/push";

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
  // Best-effort Web Push alongside the in-app notification (no-op if unconfigured).
  await Promise.all(
    members.map((m) =>
      sendPushToUser(m.userId, { title: params.title, body: params.body, link: params.link }).catch(
        () => undefined
      )
    )
  );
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
  await sendPushToUser(params.userId, {
    title: params.title,
    body: params.body,
    link: params.link,
  }).catch(() => undefined);
}

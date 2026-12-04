import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { pushConfigured } from "@/lib/push";

/** GET: tell the client whether push is configured + the public VAPID key. */
export async function GET() {
  return NextResponse.json({
    configured: pushConfigured(),
    publicKey: process.env.VAPID_PUBLIC_KEY || null,
  });
}

/** POST: save (or refresh) this device's push subscription for the user. */
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  if (!pushConfigured()) {
    return NextResponse.json({ error: "Push notifications are not configured yet." }, { status: 501 });
  }

  let endpoint = "";
  let p256dh = "";
  let auth = "";
  try {
    const body = (await req.json()) as {
      subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
    };
    endpoint = body.subscription?.endpoint || "";
    p256dh = body.subscription?.keys?.p256dh || "";
    auth = body.subscription?.keys?.auth || "";
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!endpoint || !p256dh || !auth) {
    return NextResponse.json({ error: "Incomplete subscription." }, { status: 400 });
  }

  await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: { userId, endpoint, p256dh, auth },
    update: { userId, p256dh, auth },
  });
  return NextResponse.json({ ok: true });
}

/** DELETE: remove this device's subscription. */
export async function DELETE(req: Request) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  let endpoint = "";
  try {
    const body = (await req.json()) as { endpoint?: string };
    endpoint = body.endpoint || "";
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (endpoint) {
    await prisma.pushSubscription.deleteMany({ where: { endpoint, userId } });
  }
  return NextResponse.json({ ok: true });
}

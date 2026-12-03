import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ensureApartmentAdmin, requireMembership, requireUserApartment } from "@/lib/authz";
import { createPayPalOrder, paypalConfigured } from "@/lib/paypal";
import { planPriceCents } from "@/lib/plans";

export async function POST(req: Request) {
  if (!paypalConfigured()) {
    return NextResponse.json({ error: "Payments are not configured yet." }, { status: 501 });
  }

  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  let plan = "";
  try {
    const body = (await req.json()) as { plan?: string };
    plan = (body.plan || "").toUpperCase();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (plan !== "BASIC" && plan !== "PRO") {
    return NextResponse.json({ error: "Plan must be BASIC or PRO." }, { status: 400 });
  }

  try {
    const membership = await requireUserApartment(userId);
    await ensureApartmentAdmin(membership.apartmentId);
    const fresh = await requireMembership(userId, membership.apartmentId);
    if (!fresh.isAdmin) {
      return NextResponse.json({ error: "Only apartment admins can upgrade the plan." }, { status: 403 });
    }

    const memberCount = await prisma.apartmentMember.count({
      where: { apartmentId: membership.apartmentId },
    });
    // Amount is computed server-side from pricing × member count — never from the client.
    const amountCents = planPriceCents(plan, memberCount);
    if (!amountCents) {
      return NextResponse.json({ error: "Unknown plan." }, { status: 400 });
    }

    const customId = `${membership.apartmentId}:${plan}:${userId}`;
    const order = await createPayPalOrder(
      amountCents,
      "USD",
      customId,
      `Rentify ${plan === "BASIC" ? "Basic" : "Pro"} — 1 month (${memberCount} roommate${memberCount === 1 ? "" : "s"})`
    );
    return NextResponse.json({ id: order.id });
  } catch (err) {
    console.error("PayPal create-order failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Could not start checkout. Please try again." }, { status: 502 });
  }
}

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { requireMembership } from "@/lib/authz";
import { capturePayPalOrder, getPayPalOrder, paypalConfigured } from "@/lib/paypal";
import { planPriceCents } from "@/lib/plans";
import { applyPaidPlan } from "@/lib/payments";
import { notifyApartmentMembers } from "@/lib/notify";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  if (!paypalConfigured()) {
    return NextResponse.json({ error: "Payments are not configured yet." }, { status: 501 });
  }

  let orderId = "";
  try {
    const body = (await req.json()) as { orderId?: string };
    orderId = body.orderId || "";
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!orderId) {
    return NextResponse.json({ error: "Missing orderId." }, { status: 400 });
  }

  try {
    // Read the order from PayPal first: custom_id tells us which apartment/plan
    // this order was created for, and the amount PayPal holds for it.
    const order = await getPayPalOrder(orderId);
    const unit = order.purchase_units?.[0];
    const [apartmentId, plan, orderUserId] = (unit?.custom_id || "").split(":");
    if (!apartmentId || !plan || orderUserId !== userId) {
      return NextResponse.json({ error: "This order does not belong to your account." }, { status: 403 });
    }

    const membership = await requireMembership(userId, apartmentId);
    if (!membership.isAdmin) {
      return NextResponse.json({ error: "Only apartment admins can upgrade the plan." }, { status: 403 });
    }

    const memberCount = await prisma.apartmentMember.count({ where: { apartmentId } });
    const expectedCents = planPriceCents(plan, memberCount);
    const orderAmount = unit?.amount;
    if (!expectedCents || !orderAmount) {
      return NextResponse.json({ error: "Could not verify the order amount." }, { status: 400 });
    }
    const orderCents = Math.round(parseFloat(orderAmount.value) * 100);
    if (orderAmount.currency_code !== "USD" || orderCents !== expectedCents) {
      return NextResponse.json({ error: "Order amount does not match the plan price." }, { status: 400 });
    }

    const captured = await capturePayPalOrder(orderId);
    const capture = captured.purchase_units?.[0]?.payments?.captures?.[0];
    if (captured.status !== "COMPLETED" || !capture || capture.status !== "COMPLETED") {
      return NextResponse.json({ error: "Payment was not completed." }, { status: 402 });
    }
    const capturedCents = Math.round(parseFloat(capture.amount.value) * 100);
    if (capture.amount.currency_code !== "USD" || capturedCents !== expectedCents) {
      return NextResponse.json({ error: "Captured amount does not match the plan price." }, { status: 400 });
    }

    const { alreadyApplied } = await applyPaidPlan({
      apartmentId,
      userId,
      plan,
      providerOrderId: orderId,
      amountCents: capturedCents,
      currency: "USD",
    });

    if (!alreadyApplied) {
      await notifyApartmentMembers({
        apartmentId,
        actorId: userId,
        type: "PLAN_UPGRADED",
        title: "Plan upgraded",
        body: `Your apartment is now on the ${plan === "BASIC" ? "Basic" : "Pro"} plan for 30 days.`,
        link: "/roommates",
      }).catch(() => undefined);
    }

    return NextResponse.json({ status: "COMPLETED", plan });
  } catch (err) {
    console.error("PayPal capture-order failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Could not complete payment. Please try again." }, { status: 502 });
  }
}

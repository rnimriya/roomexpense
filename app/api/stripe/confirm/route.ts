import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { requireMembership } from "@/lib/authz";
import { getStripeCheckoutSession, stripeConfigured } from "@/lib/stripe";
import { normalizePeriod, planPriceCents } from "@/lib/plans";
import { applyPaidPlan } from "@/lib/payments";
import { notifyApartmentMembers } from "@/lib/notify";

/**
 * Called from /billing/success after Stripe redirects back. The session is
 * re-read from Stripe server-side and only applied when payment_status is
 * "paid" and the amount matches the flat household price. Idempotent.
 */
export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  if (!stripeConfigured()) {
    return NextResponse.json({ error: "Card payments are not configured yet." }, { status: 501 });
  }

  let sessionId = "";
  try {
    const body = (await req.json()) as { sessionId?: string };
    sessionId = body.sessionId || "";
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!sessionId) {
    return NextResponse.json({ error: "Missing sessionId." }, { status: 400 });
  }

  try {
    const checkout = await getStripeCheckoutSession(sessionId);
    const meta = checkout.metadata || {};
    if (meta.userId !== userId || !meta.apartmentId) {
      return NextResponse.json({ error: "This checkout does not belong to your account." }, { status: 403 });
    }
    const membership = await requireMembership(userId, meta.apartmentId);
    if (!membership.isAdmin) {
      return NextResponse.json({ error: "Only apartment admins can upgrade the plan." }, { status: 403 });
    }
    if (checkout.payment_status !== "paid") {
      return NextResponse.json({ error: "Payment was not completed." }, { status: 402 });
    }
    const period = normalizePeriod(meta.period);
    const expectedCents = planPriceCents("PREMIUM", period);
    if (!expectedCents || checkout.amount_total !== expectedCents || (checkout.currency || "").toLowerCase() !== "usd") {
      return NextResponse.json({ error: "Paid amount does not match the plan price." }, { status: 400 });
    }

    const { alreadyApplied } = await applyPaidPlan({
      apartmentId: meta.apartmentId,
      userId,
      plan: "PREMIUM",
      provider: "STRIPE",
      period,
      providerOrderId: checkout.id,
      amountCents: expectedCents,
      currency: "USD",
    });

    if (!alreadyApplied) {
      await notifyApartmentMembers({
        apartmentId: meta.apartmentId,
        actorId: userId,
        type: "PLAN_UPGRADED",
        title: "Plan upgraded",
        body: `Your household is now on Rentify Premium for ${period === "YEARLY" ? "1 year" : "30 days"}.`,
        link: "/roommates",
      }).catch(() => undefined);
    }

    return NextResponse.json({ status: "COMPLETED", plan: "PREMIUM" });
  } catch (err) {
    console.error("Stripe confirm failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Could not confirm payment. Please try again." }, { status: 502 });
  }
}

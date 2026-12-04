import { NextResponse } from "next/server";
import { verifyStripeWebhookSignature } from "@/lib/stripe";
import { normalizePeriod, planPriceCents } from "@/lib/plans";
import { applyPaidPlan } from "@/lib/payments";

/**
 * Stripe webhook: applies Premium on checkout.session.completed.
 * Honest 501 when STRIPE_WEBHOOK_SECRET is not set (nothing is faked).
 * The /api/stripe/confirm route covers the redirect-return path, and
 * applyPaidPlan is idempotent, so webhook + confirm cannot double-apply.
 */
export async function POST(req: Request) {
  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    return NextResponse.json(
      { error: "Stripe webhook is not configured (STRIPE_WEBHOOK_SECRET unset)." },
      { status: 501 }
    );
  }

  const rawBody = await req.text();
  const signature = req.headers.get("stripe-signature");
  if (!verifyStripeWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }

  let event: { type?: string; data?: { object?: Record<string, unknown> } };
  try {
    event = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  if (event.type !== "checkout.session.completed") {
    return NextResponse.json({ received: true });
  }

  const obj = (event.data?.object || {}) as {
    id?: string;
    payment_status?: string;
    amount_total?: number;
    currency?: string;
    metadata?: Record<string, string>;
  };
  const meta = obj.metadata || {};
  if (obj.payment_status !== "paid" || !obj.id || !meta.apartmentId || !meta.userId) {
    return NextResponse.json({ received: true });
  }
  const period = normalizePeriod(meta.period);
  const expectedCents = planPriceCents("PREMIUM", period);
  if (!expectedCents || obj.amount_total !== expectedCents || (obj.currency || "").toLowerCase() !== "usd") {
    return NextResponse.json({ received: true });
  }

  await applyPaidPlan({
    apartmentId: meta.apartmentId,
    userId: meta.userId,
    plan: "PREMIUM",
    provider: "STRIPE",
    period,
    providerOrderId: obj.id,
    amountCents: expectedCents,
    currency: "USD",
  }).catch((err) => {
    console.error("Stripe webhook apply failed:", err instanceof Error ? err.message : err);
  });

  return NextResponse.json({ received: true });
}

import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ensureApartmentAdmin, requireMembership, requireUserApartment } from "@/lib/authz";
import { createStripeCheckoutSession, stripeConfigured } from "@/lib/stripe";
import { normalizePeriod, planPriceCents } from "@/lib/plans";

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://roomexpense-seven.vercel.app";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  if (!stripeConfigured()) {
    return NextResponse.json({ error: "Card payments are not configured yet." }, { status: 501 });
  }

  let periodRaw: unknown;
  try {
    const body = (await req.json()) as { period?: string };
    periodRaw = body.period;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const period = normalizePeriod(periodRaw);

  try {
    const membership = await requireUserApartment(userId);
    await ensureApartmentAdmin(membership.apartmentId);
    const fresh = await requireMembership(userId, membership.apartmentId);
    if (!fresh.isAdmin) {
      return NextResponse.json({ error: "Only apartment admins can upgrade the plan." }, { status: 403 });
    }

    const amountCents = planPriceCents("PREMIUM", period);
    if (!amountCents) {
      return NextResponse.json({ error: "Unknown plan." }, { status: 400 });
    }

    const checkout = await createStripeCheckoutSession({
      amountCents,
      currency: "USD",
      description: `Rentify Premium — ${period === "YEARLY" ? "1 year" : "1 month"} (whole household)`,
      successUrl: `${BASE_URL}/billing/success?session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${BASE_URL}/roommates`,
      metadata: {
        apartmentId: membership.apartmentId,
        userId,
        plan: "PREMIUM",
        period,
      },
    });
    if (!checkout.url) {
      return NextResponse.json({ error: "Could not start checkout. Please try again." }, { status: 502 });
    }
    return NextResponse.json({ url: checkout.url, id: checkout.id });
  } catch (err) {
    console.error("Stripe create-checkout failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Could not start checkout. Please try again." }, { status: 502 });
  }
}

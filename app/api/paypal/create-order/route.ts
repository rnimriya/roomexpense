import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ensureApartmentAdmin, requireMembership, requireUserApartment } from "@/lib/authz";
import { createPayPalOrder, paypalConfigured } from "@/lib/paypal";
import { normalizePeriod, planPriceCents } from "@/lib/plans";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }

  if (!paypalConfigured()) {
    return NextResponse.json({ error: "Payments are not configured yet." }, { status: 501 });
  }

  let plan = "";
  let periodRaw: unknown;
  try {
    const body = (await req.json()) as { plan?: string; period?: string };
    plan = (body.plan || "PREMIUM").toUpperCase();
    periodRaw = body.period;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (plan !== "PREMIUM" && plan !== "BASIC" && plan !== "PRO") {
    return NextResponse.json({ error: "Plan must be PREMIUM." }, { status: 400 });
  }
  const period = normalizePeriod(periodRaw);

  try {
    const membership = await requireUserApartment(userId);
    await ensureApartmentAdmin(membership.apartmentId);
    const fresh = await requireMembership(userId, membership.apartmentId);
    if (!fresh.isAdmin) {
      return NextResponse.json({ error: "Only apartment admins can upgrade the plan." }, { status: 403 });
    }

    // Flat per-household price, computed server-side — never from the client.
    const amountCents = planPriceCents("PREMIUM", period);
    if (!amountCents) {
      return NextResponse.json({ error: "Unknown plan." }, { status: 400 });
    }

    const customId = `${membership.apartmentId}:PREMIUM:${period}:${userId}`;
    const order = await createPayPalOrder(
      amountCents,
      "USD",
      customId,
      `Rentify Premium — ${period === "YEARLY" ? "1 year" : "1 month"} (whole household)`
    );
    return NextResponse.json({ id: order.id });
  } catch (err) {
    console.error("PayPal create-order failed:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Could not start checkout. Please try again." }, { status: 502 });
  }
}

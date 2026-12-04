/**
 * Stripe Checkout client (server-only), plain fetch — no SDK dependency,
 * same pattern as lib/paypal.ts.
 *
 * Choice: one-time Checkout payments (mode=payment) mirroring the PayPal
 * flow — Premium is granted for 30/365 days per verified payment, not an
 * auto-renewing subscription. Secrets from env: STRIPE_SECRET_KEY,
 * STRIPE_WEBHOOK_SECRET. NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY is only used
 * client-side to decide whether to show the card option as available.
 */
import crypto from "crypto";

export function stripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY);
}

async function stripeFetch(path: string, init: RequestInit): Promise<Response> {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe is not configured (STRIPE_SECRET_KEY missing).");
  return fetch(`https://api.stripe.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/x-www-form-urlencoded",
      ...(init.headers || {}),
    },
  });
}

export type StripeCheckoutSession = {
  id: string;
  url?: string | null;
  status?: string;
  payment_status?: string;
  amount_total?: number | null;
  currency?: string | null;
  metadata?: Record<string, string> | null;
};

export async function createStripeCheckoutSession(input: {
  amountCents: number;
  currency: string;
  description: string;
  successUrl: string;
  cancelUrl: string;
  metadata: Record<string, string>;
}): Promise<StripeCheckoutSession> {
  const params = new URLSearchParams();
  params.set("mode", "payment");
  params.set("success_url", input.successUrl);
  params.set("cancel_url", input.cancelUrl);
  params.set("line_items[0][quantity]", "1");
  params.set("line_items[0][price_data][currency]", input.currency.toLowerCase());
  params.set("line_items[0][price_data][unit_amount]", String(input.amountCents));
  params.set("line_items[0][price_data][product_data][name]", input.description);
  for (const [k, v] of Object.entries(input.metadata)) {
    params.set(`metadata[${k}]`, v);
  }
  const res = await stripeFetch("/v1/checkout/sessions", {
    method: "POST",
    body: params.toString(),
  });
  if (!res.ok) throw new Error(`Stripe create-session failed (${res.status}).`);
  return (await res.json()) as StripeCheckoutSession;
}

export async function getStripeCheckoutSession(sessionId: string): Promise<StripeCheckoutSession> {
  const res = await stripeFetch(`/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
    method: "GET",
  });
  if (!res.ok) throw new Error(`Stripe get-session failed (${res.status}).`);
  return (await res.json()) as StripeCheckoutSession;
}

/** Verify a Stripe webhook signature (t=...,v1=...) against STRIPE_WEBHOOK_SECRET. */
export function verifyStripeWebhookSignature(rawBody: string, signatureHeader: string | null): boolean {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !signatureHeader) return false;
  const parts = Object.fromEntries(
    signatureHeader.split(",").map((p) => {
      const [k, v] = p.split("=");
      return [k?.trim(), v?.trim()];
    })
  ) as Record<string, string | undefined>;
  const timestamp = parts["t"];
  const signature = parts["v1"];
  if (!timestamp || !signature) return false;
  // Reject stale signatures (5 minute tolerance, same as Stripe's default).
  const ts = parseInt(timestamp, 10);
  if (!Number.isFinite(ts) || Math.abs(Date.now() / 1000 - ts) > 300) return false;
  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  } catch {
    return false;
  }
}
